import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, EyeOff, Library, Loader2, Plus, Gamepad2 } from "lucide-react";
import { type Game } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { coverSrc } from "@/lib/cover";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { addDiscoveryGameToLibrary } from "@/lib/discover-hidden-mutation";
import { useToast } from "@/hooks/use-toast";

/** The write limiter allows 30 adds a minute: wait out the window, then retry the same game. */
const RATE_LIMIT_RETRY_MS = 5000;
const RATE_LIMIT_MAX_RETRIES = 13;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Franchise groups longer than this are collapsed behind a "Show more" button. */
const COLLAPSED_COUNT = 6;

export interface FranchiseGroup {
  name: string;
  games: Game[];
}

type AddStatus = "wanted" | "owned";

interface GameFranchiseProps {
  readonly igdbId: number;
}

export function useGameFranchise(igdbId: number | null | undefined) {
  return useQuery<FranchiseGroup[]>({
    queryKey: ["/api/igdb/game", igdbId, "franchise"],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/igdb/game/${igdbId}/franchise`);
      const data: unknown = await res.json();
      // Anything but a list of groups means no franchise data.
      return Array.isArray(data) ? (data as FranchiseGroup[]) : [];
    },
    enabled: typeof igdbId === "number",
    staleTime: 10 * 60 * 1000,
  });
}

/** "Same franchise" section: other games of the franchise with per-game and bulk add. */
export default function GameFranchise({ igdbId }: GameFranchiseProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: groups = [], isLoading } = useGameFranchise(igdbId);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Leaving the page (or logging out, which unmounts it) must stop a batch that is waiting on
  // the rate limiter, so it can never add games under another account.
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const {
    data: libraryData,
    isPending: libraryPending,
    isError: libraryError,
    refetch: refetchLibrary,
  } = useQuery<Game[]>({
    queryKey: ["/api/games", "", true],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/games?includeHidden=true");
      return res.json();
    },
  });
  const libraryByIgdbId = useMemo(() => {
    const map = new Map<number, Game>();
    for (const g of libraryData ?? []) if (g.igdbId != null) map.set(g.igdbId, g);
    return map;
  }, [libraryData]);

  const missing = useMemo(() => {
    const seen = new Set<number>();
    const list: Game[] = [];
    for (const group of groups) {
      for (const g of group.games) {
        if (g.igdbId == null || seen.has(g.igdbId) || libraryByIgdbId.has(g.igdbId)) continue;
        seen.add(g.igdbId);
        list.push(g);
      }
    }
    return list;
  }, [groups, libraryByIgdbId]);

  const addMutation = useMutation({
    mutationFn: async ({ games, status }: { games: Game[]; status: AddStatus }) => {
      let added = 0;
      let failed = 0;
      // Sequential: the add endpoint is rate limited and does duplicate detection.
      for (const game of games) {
        for (let attempt = 0; ; attempt++) {
          if (unmountedRef.current) {
            return { added, failed, status, skipped: games.length - added - failed };
          }
          try {
            await addDiscoveryGameToLibrary(game, status);
            added += 1;
            break;
          } catch (error) {
            const throttled = error instanceof ApiError && error.status === 429;
            if (throttled && attempt < RATE_LIMIT_MAX_RETRIES) {
              await sleep(RATE_LIMIT_RETRY_MS);
              continue; // the next pass checks for cancellation before it sends anything
            }
            failed += 1;
            break;
          }
        }
      }
      return { added, failed, status, skipped: 0 };
    },
    onSuccess: ({ added, failed, status, skipped }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      const where = status === "wanted" ? "your wishlist" : "your library";
      if (skipped > 0) {
        const failedPart = failed > 0 ? `${failed} failed, ` : "";
        toast({
          description: `Added ${added} to ${where}; ${failedPart}${skipped} not added (cancelled)`,
          variant: failed > 0 ? "destructive" : undefined,
        });
        return;
      }
      if (failed > 0) {
        toast({
          description: `Added ${added} to ${where}, ${failed} failed`,
          variant: "destructive",
        });
      } else {
        toast({ description: `Added ${added} ${added === 1 ? "game" : "games"} to ${where}` });
      }
    },
    onError: () => {
      toast({ description: "Failed to add games", variant: "destructive" });
    },
  });

  // A failed background refetch keeps the library data already loaded.
  if (libraryError && libraryData === undefined) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>
          <InterfaceText source={"interface.could_not_check_your_library_87733dcd"} />
        </span>
        <Button
          size="sm"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={() => void refetchLibrary()}
        >
          <InterfaceText source={"interface.retry_8036af59"} />
        </Button>
      </div>
    );
  }

  // Wait for the library too, so owned games never flash as missing or get re-added.
  if (isLoading || libraryPending) {
    return (
      <div
        className="h-24 animate-pulse rounded-lg bg-muted"
        aria-label="Loading franchise"
        data-i18n-aria-label={"interface.loading_franchise_f0d07054"}
      />
    );
  }
  if (groups.length === 0) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {missing.length > 0 ? (
            `${missing.length} ${missing.length === 1 ? "game is" : "games are"} not in your library yet.`
          ) : (
            <InterfaceText source={"interface.all_the_other_games_of_this_fran_0fc16791"} />
          )}
        </p>
        {missing.length > 0 && (
          <Button
            size="sm"
            className="min-h-11 sm:min-h-9"
            disabled={addMutation.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            {addMutation.isPending ? (
              <Loader2 className="me-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="me-2 h-4 w-4" />
            )}
            <InterfaceText source={"interface.add_all_missing_1070bf77"} />
            {missing.length})
          </Button>
        )}
      </div>

      {groups.map((group) => {
        const isExpanded = expanded[group.name] ?? false;
        const shown = isExpanded ? group.games : group.games.slice(0, COLLAPSED_COUNT);
        return (
          <div key={group.name} className="space-y-2">
            {groups.length > 1 && (
              <h3 className="text-sm font-medium text-muted-foreground">{group.name}</h3>
            )}
            <ul className="divide-y divide-border rounded-lg border border-border">
              {shown.map((g) => {
                const local = g.igdbId != null ? libraryByIgdbId.get(g.igdbId) : undefined;
                const year = g.releaseDate ? g.releaseDate.slice(0, 4) : "TBA";
                return (
                  <li key={g.id} className="flex items-center gap-3 p-3">
                    {g.coverUrl ? (
                      <img
                        src={coverSrc(g.coverUrl)}
                        alt=""
                        data-i18n-alt={""}
                        loading="lazy"
                        className="h-16 w-12 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded bg-muted">
                        <Gamepad2 className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{g.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {year}
                        {g.platforms?.length ? ` · ${g.platforms.slice(0, 3).join(", ")}` : ""}
                      </p>
                    </div>
                    {local ? (
                      <Badge variant="secondary" className="shrink-0 gap-1">
                        {local.hidden ? (
                          <EyeOff className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        {local.hidden ? (
                          <InterfaceText source={"interface.hidden_3c2dfe59"} />
                        ) : local.status === "wanted" ? (
                          <InterfaceText source={"navigation.wishlist"} />
                        ) : (
                          <InterfaceText source={"interface.in_library_291b799d"} />
                        )}
                      </Badge>
                    ) : (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11 shrink-0 sm:min-h-9"
                            disabled={addMutation.isPending}
                            aria-label={`Add ${g.title}`}
                            data-i18n-aria-label={`Add ${g.title}`}
                          >
                            <Plus className="me-1 h-4 w-4" />

                            <InterfaceText source={"interface.add_9dc3aa14"} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="min-h-11 sm:min-h-8"
                            onSelect={() => addMutation.mutate({ games: [g], status: "wanted" })}
                          >
                            <InterfaceText source={"interface.add_to_wishlist_794ceda0"} />
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="min-h-11 sm:min-h-8"
                            onSelect={() => addMutation.mutate({ games: [g], status: "owned" })}
                          >
                            <Library className="me-2 h-4 w-4" />

                            <InterfaceText source={"interface.add_to_library_23858bb2"} />
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </li>
                );
              })}
            </ul>
            {group.games.length > COLLAPSED_COUNT && (
              <Button
                variant="ghost"
                size="sm"
                className="min-h-11 sm:min-h-9"
                onClick={() => setExpanded((prev) => ({ ...prev, [group.name]: !isExpanded }))}
              >
                {isExpanded ? (
                  <InterfaceText source={"interface.show_less_4043bfcd"} />
                ) : (
                  `Show all ${group.games.length}`
                )}
              </Button>
            )}
          </div>
        );
      })}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              <InterfaceText source={"interface.add_all_missing_games_cdfbd179"} />
            </AlertDialogTitle>
            <AlertDialogDescription>
              {missing.length} {missing.length === 1 ? "game" : "games"}{" "}
              <InterfaceText source={"interface.from_this_franchise_will_be_adde_ab7b05a2"} />
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <InterfaceText source={"interface.cancel_35afca3b"} />
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => addMutation.mutate({ games: missing, status: "wanted" })}
            >
              <InterfaceText source={"interface.add_9dc3aa14"} /> {missing.length}{" "}
              <InterfaceText source={"interface.to_wishlist_8ae8ad23"} />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
