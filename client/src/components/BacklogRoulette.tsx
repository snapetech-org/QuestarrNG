import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { TAGS_KEY, type Tag } from "@/lib/tags";
import { gameDetailsPath } from "@/lib/routes";
import { Dices, Gamepad2, Loader2 } from "lucide-react";
import type { Game } from "@shared/schema";
import { coverSrc } from "@/lib/cover";
import { formatInterfaceMessage, useInterfaceLanguage } from "@/lib/interface-locale";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import StatusBadge from "./StatusBadge";
import { InterfaceText } from "./InterfaceText";

type Pool = "owned" | "playing" | "all";
type Length = "all" | "short" | "weekend";
type Favour = "balanced" | "quick";
const SNOOZED_KEY = "questarr:roulette-snoozed";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function randomIndex(length: number): number {
  if (length <= 1) return 0;
  const range = 0x1_0000_0000;
  const limit = range - (range % length);
  while (true) {
    const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
    if (value < limit) return value % length;
  }
}

const ALL_POOLS: Pool[] = ["owned", "playing", "all"];

/** Draw from a filtered game list and let users inspect or mark a game as Playing. */
export default function BacklogRoulette({
  games,
  loading,
  onStartPlaying,
  pools = ALL_POOLS,
  tags: suppliedTags,
  tagId: suppliedTagId,
  tagGameIds: suppliedTagGameIds,
  onTagChange,
}: {
  games: Game[];
  loading: boolean;
  /** Omit to hide the "Mark as Playing" action (e.g. when every game is already playing). */
  onStartPlaying?: (gameId: string) => Promise<void>;
  /** Pools offered in the "Pick from" select; the first one is the default draw. */
  pools?: Pool[];
  tags?: Tag[];
  tagId?: string;
  tagGameIds?: Set<string> | null;
  onTagChange?: (tagId: string) => void;
}) {
  const { language, t, languageFor, directionFor } = useInterfaceLanguage();
  const [open, setOpen] = useState(false);
  const [pool, setPool] = useState<Pool>(pools[0] ?? "all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState(suppliedTagId ?? "all");
  const [length, setLength] = useState<Length>("all");
  const [favour, setFavour] = useState<Favour>("balanced");
  const [onlyInstalled, setOnlyInstalled] = useState(false);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const [drawnIds, setDrawnIds] = useState<string[]>([]);
  const [, navigate] = useLocation();
  const [starting, setStarting] = useState(false);
  const { data: fetchedTags = [] } = useQuery<Tag[]>({ queryKey: TAGS_KEY });
  const tags = suppliedTags ?? fetchedTags;
  const { data: gamesWithTag } = useQuery<Game[]>({
    queryKey: [`/api/tags/${tagFilter}/games`],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/tags/${tagFilter}/games`);
      return response.json();
    },
    enabled: suppliedTagGameIds === undefined && tagFilter !== "all",
  });
  const taggedGameIds = useMemo(
    () => suppliedTagGameIds ?? new Set(gamesWithTag?.map((game) => game.id) ?? []),
    [gamesWithTag, suppliedTagGameIds]
  );
  const tagIsLoading =
    tagFilter !== "all" && suppliedTagGameIds === null && suppliedTagId !== undefined;
  const availableGames = useMemo(
    () =>
      tagIsLoading
        ? []
        : tagFilter === "all"
          ? games
          : games.filter((game) => taggedGameIds.has(game.id)),
    [games, tagFilter, tagIsLoading, taggedGameIds]
  );
  const activeSnoozes = useMemo(
    () => Object.fromEntries(Object.entries(snoozed).filter(([, until]) => until > Date.now())),
    [snoozed]
  );
  const candidates = useMemo(() => {
    return availableGames.filter(
      (game) =>
        !game.hidden &&
        (pool === "all" || game.status === pool) &&
        (!onlyInstalled || Boolean(game.libraryPath)) &&
        !activeSnoozes[game.id] &&
        (length === "all" ||
          (Number(game.timeToBeatNormally) > 0 &&
            Number(game.timeToBeatNormally) <= (length === "short" ? 5 : 15)))
    );
  }, [availableGames, activeSnoozes, length, onlyInstalled, pool]);
  const selected = candidates.find((game) => game.id === selectedId);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(SNOOZED_KEY) ?? "{}") as Record<
        string,
        number
      >;
      setSnoozed(
        Object.fromEntries(Object.entries(stored).filter(([, until]) => until > Date.now()))
      );
    } catch {
      setSnoozed({});
    }
  }, []);
  useEffect(() => {
    if (suppliedTagId !== undefined) setTagFilter(suppliedTagId);
  }, [suppliedTagId]);
  useEffect(() => {
    if (!selectedId || !candidates.some((game) => game.id === selectedId)) setSelectedId(null);
  }, [candidates, selectedId]);

  /** Draw uniformly from the chosen pool, skipping the previous game when possible. */
  function roll(
    nextPool = pool,
    options: {
      length?: Length;
      favour?: Favour;
      onlyInstalled?: boolean;
      resetDrawn?: boolean;
    } = {}
  ) {
    const nextLength = options.length ?? length;
    const nextFavour = options.favour ?? favour;
    const nextOnlyInstalled = options.onlyInstalled ?? onlyInstalled;
    let latestSnoozes = snoozed;
    try {
      const stored = JSON.parse(localStorage.getItem(SNOOZED_KEY) ?? "{}") as Record<
        string,
        number
      >;
      latestSnoozes = Object.fromEntries(
        Object.entries(stored).filter(([, until]) => until > Date.now())
      );
      if (JSON.stringify(latestSnoozes) !== JSON.stringify(snoozed)) setSnoozed(latestSnoozes);
    } catch {
      // Keep the in-memory snooze list if storage is unavailable.
    }
    const eligible = (tagIsLoading ? [] : availableGames).filter(
      (game) =>
        !game.hidden &&
        (nextPool === "all" || game.status === nextPool) &&
        (!nextOnlyInstalled || Boolean(game.libraryPath)) &&
        (nextLength === "all" ||
          (Number(game.timeToBeatNormally) > 0 &&
            Number(game.timeToBeatNormally) <= (nextLength === "short" ? 5 : 15)))
    );
    const unsnoozed = eligible.filter(
      (game) => !(activeSnoozes[game.id] || (latestSnoozes[game.id] ?? 0) > Date.now())
    );
    const drawPool = unsnoozed.length ? unsnoozed : eligible;
    const currentId = selectedId;
    if (options.resetDrawn) setDrawnIds([]);
    const unseen = options.resetDrawn
      ? drawPool
      : drawPool.filter((game) => !drawnIds.includes(game.id));
    const choices = (unseen.length ? unseen : drawPool).filter((game) => game.id !== currentId);
    if (choices.length === 0 && drawPool.length) choices.push(...drawPool);
    if (!choices.length) {
      setSelectedId(null);
      return;
    }
    // Reject the remainder of the uint32 range so modulo does not bias the draw.
    const weights = choices.map((game) =>
      nextFavour === "quick" ? 1 / Math.max(1, Number(game.timeToBeatNormally) || 1) : 1
    );
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const slots = 1000;
    const limit = Math.floor(2 ** 32 / slots) * slots;
    let draw;
    do {
      [draw = 0] = crypto.getRandomValues(new Uint32Array(1));
    } while (draw >= limit);
    const ticket = draw % slots;
    let cursor = 0;
    for (let i = 0; i < choices.length; i += 1) {
      cursor += (weights[i]! / totalWeight) * slots;
      if (ticket < cursor) {
        const chosenId = choices[i]?.id ?? null;
        setSelectedId(chosenId);
        if (chosenId) setDrawnIds((current) => [...new Set([...current, chosenId])]);
        return;
      }
    }
    const chosenId = choices.at(-1)?.id ?? null;
    setSelectedId(chosenId);
    if (chosenId) setDrawnIds((current) => [...new Set([...current, chosenId])]);
  }

  useEffect(() => {
    if (tagFilter === "all") return;
    if (suppliedTagGameIds !== undefined) {
      if (suppliedTagGameIds === null) {
        setSelectedId(null);
        return;
      }
      const tagged = games.filter((game) => suppliedTagGameIds.has(game.id));
      const eligible = tagged.filter(
        (game) =>
          !game.hidden &&
          (pool === "all" || game.status === pool) &&
          (!onlyInstalled || Boolean(game.libraryPath)) &&
          (length === "all" ||
            (Number(game.timeToBeatNormally) > 0 &&
              Number(game.timeToBeatNormally) <= (length === "short" ? 5 : 15)))
      );
      setSelectedId(eligible[0]?.id ?? null);
      return;
    }
    if (gamesWithTag === undefined) return;
    const eligible = games.filter(
      (game) =>
        taggedGameIds.has(game.id) && !game.hidden && (pool === "all" || game.status === pool)
    );
    if (!eligible.length) {
      setSelectedId(null);
      return;
    }
    setSelectedId(eligible[randomIndex(eligible.length)]?.id ?? null);
  }, [
    tagFilter,
    gamesWithTag,
    games,
    pool,
    taggedGameIds,
    suppliedTagGameIds,
    onlyInstalled,
    length,
  ]);

  useEffect(() => {
    if (open) roll(pool, { resetDrawn: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function snoozeSelected() {
    if (!selected) return;
    let latest = snoozed;
    try {
      latest = { ...snoozed, ...JSON.parse(localStorage.getItem(SNOOZED_KEY) ?? "{}") };
    } catch {
      /* keep memory */
    }
    const next = { ...latest, [selected.id]: Date.now() + SNOOZE_MS };
    setSnoozed(next);
    try {
      localStorage.setItem(SNOOZED_KEY, JSON.stringify(next));
    } catch {
      /* retain session state */
    }
    const remaining = candidates.filter(
      (game) => game.id !== selected.id && !((next[game.id] ?? 0) > Date.now())
    );
    setSelectedId(remaining[0]?.id ?? null);
  }

  function restoreSnoozed() {
    setSnoozed({});
    try {
      localStorage.removeItem(SNOOZED_KEY);
    } catch {
      /* in-memory state is authoritative */
    }
    roll(pool, { resetDrawn: true });
  }

  /** Save the selected game's status; keep the dialog open if the save fails. */
  async function startPlaying() {
    if (!selected || !onStartPlaying) return;
    setStarting(true);
    try {
      await onStartPlaying(selected.id);
      setOpen(false);
    } catch {
      // The Library mutation shows its error toast. Keep the selection open to retry.
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (starting) return;
          setOpen(value);
        }}
      >
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5"
            disabled={loading}
            aria-label={t("interface.pick_a_game_c1a9f0fb")}
            data-i18n-aria-label={t("interface.pick_a_game_c1a9f0fb")}
          >
            <Dices className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              <InterfaceText source="interface.pick_a_game_c1a9f0fb" />
            </span>
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Dices className="h-5 w-5 text-primary" />
              <InterfaceText source="interface.backlog_roulette_a636d178" />
            </DialogTitle>
            <DialogDescription>
              <InterfaceText source="interface.too_many_games_nothing_to_play_let_6cb0fba3" />
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="roulette-pool">
              <InterfaceText source="interface.pick_from_cd0562f8" />
            </Label>
            <Select
              value={pool}
              disabled={starting || loading}
              onValueChange={(value) => {
                const nextPool = value as Pool;
                setPool(nextPool);
                roll(nextPool, { resetDrawn: true });
              }}
            >
              <SelectTrigger id="roulette-pool">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pools.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value === "owned" ? (
                      <InterfaceText source="interface.owned_games_daef9331" />
                    ) : value === "playing" ? (
                      <InterfaceText source="interface.currently_playing_11f33077" />
                    ) : (
                      <InterfaceText source="interface.all_visible_games_21a37c61" />
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              <InterfaceText source="interface.your_current_search_and_filters_ap_d16bd663" />
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="roulette-length">
                <InterfaceText source="interface.game_length_ff337555" />
              </Label>
              <Select
                value={length}
                disabled={starting || loading}
                onValueChange={(value) => {
                  const nextLength = value as Length;
                  setLength(nextLength);
                  roll(pool, { length: nextLength, resetDrawn: true });
                }}
              >
                <SelectTrigger
                  id="roulette-length"
                  aria-label="Game length"
                  data-i18n-aria-label={"interface.game_length_ff337555"}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    <InterfaceText source="interface.any_length_16fbc937" />
                  </SelectItem>
                  <SelectItem value="short">
                    <InterfaceText source="interface.a_short_adventure_up_to_5_hours_dacf385d" />
                  </SelectItem>
                  <SelectItem value="weekend">
                    <InterfaceText source="interface.a_weekend_quest_up_to_15_hours_6149e401" />
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="roulette-favour">
                <InterfaceText source="interface.favour_ebc94c14" />
              </Label>
              <Select
                value={favour}
                disabled={starting || loading}
                onValueChange={(value) => {
                  const nextFavour = value as Favour;
                  setFavour(nextFavour);
                  roll(pool, { favour: nextFavour, resetDrawn: true });
                }}
              >
                <SelectTrigger
                  id="roulette-favour"
                  aria-label="Favour"
                  data-i18n-aria-label={"interface.favour_ebc94c14"}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="balanced">
                    <InterfaceText source="interface.even_chances_a1aa91e0" />
                  </SelectItem>
                  <SelectItem value="quick">
                    <InterfaceText source="interface.quick_wins_a5ea96ab" />
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="roulette-installed"
              checked={onlyInstalled}
              onCheckedChange={(value) => {
                const nextInstalled = value === true;
                setOnlyInstalled(nextInstalled);
                roll(pool, { onlyInstalled: nextInstalled, resetDrawn: true });
              }}
            />
            <Label htmlFor="roulette-installed">
              <InterfaceText source="interface.only_installed_games_82c3b7e6" />
            </Label>
          </div>
          {tags.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="roulette-tag">
                <InterfaceText source="interface.tag_f8835433" />
              </Label>
              <Select
                value={tagFilter}
                disabled={starting || loading}
                onValueChange={(value) => {
                  setTagFilter(value);
                  onTagChange?.(value);
                  if (suppliedTagGameIds !== undefined) roll(pool, { resetDrawn: true });
                }}
              >
                <SelectTrigger
                  id="roulette-tag"
                  aria-label="Tag"
                  data-i18n-aria-label={"interface.tag_f8835433"}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    <InterfaceText source="interface.all_tags_419dba15" />
                  </SelectItem>
                  {tags.map((tag) => (
                    <SelectItem key={tag.id} value={tag.id}>
                      {tag.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {Object.keys(activeSnoozes).length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <p>
                <InterfaceText
                  source="interface.count_snoozed_games_are_resting__d0ebefd2"
                  values={{ count: Object.keys(activeSnoozes).length }}
                />
              </p>
              <Button variant="ghost" size="sm" onClick={restoreSnoozed}>
                <InterfaceText source="interface.bring_them_back_92bf3722" />
              </Button>
            </div>
          )}
          <div aria-live="polite" aria-atomic="true">
            {selected ? (
              <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  <InterfaceText source="interface.tonight_s_quest_07b89764" />
                </p>
                <div className="flex gap-4">
                  <img
                    key={selected.id}
                    src={coverSrc(selected.coverUrl)}
                    alt={formatInterfaceMessage(
                      "interface.cover_art_for_title_44c4687e",
                      { title: selected.title },
                      language
                    )}
                    data-i18n-alt={formatInterfaceMessage(
                      "interface.cover_art_for_title_44c4687e",
                      { title: selected.title },
                      language
                    )}
                    lang={languageFor("interface.cover_art_for_title_44c4687e")}
                    dir={directionFor("interface.cover_art_for_title_44c4687e")}
                    className="w-24 sm:w-28 aspect-[3/4] shrink-0 self-start rounded-md object-cover"
                  />
                  <div className="min-w-0 space-y-2">
                    <h2 className="text-xl font-bold break-words" data-testid="roulette-title">
                      {selected.title}
                    </h2>
                    <StatusBadge status={selected.status} />
                    <p className="text-sm text-muted-foreground break-words">
                      {selected.genres?.join(" · ")}
                    </p>
                    {Number(selected.timeToBeatNormally) > 0 && (
                      <p className="text-sm text-muted-foreground">
                        <InterfaceText
                          source="interface.about_hours_hours_to_finish_933838aa"
                          values={{ hours: Number(Number(selected.timeToBeatNormally).toFixed(1)) }}
                        />
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground break-words">
                      {selected.platforms?.join(" · ")}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  <InterfaceText
                    source={
                      candidates.length === 1
                        ? "Chosen from {count} matching game."
                        : "Chosen from {count} matching games."
                    }
                    values={{ count: Intl.NumberFormat(language).format(candidates.length) }}
                  />
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed p-6 text-center space-y-2">
                <Gamepad2 className="h-8 w-8 mx-auto text-muted-foreground" />
                <p className="font-medium">
                  {candidates.length ? (
                    <InterfaceText source="interface.ready_for_another_quest_940cc507" />
                  ) : (
                    <InterfaceText source="interface.no_games_in_this_draw_5859286a" />
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {candidates.length ? (
                    <InterfaceText source="interface.roll_again_to_pick_from_your_updat_4148ccba" />
                  ) : (
                    <InterfaceText source="interface.choose_another_pool_or_adjust_your_6ba5536a" />
                  )}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => roll()}
              disabled={
                loading || starting || !candidates.length || (candidates.length === 1 && !!selected)
              }
            >
              <Dices className="h-4 w-4 me-2" />
              <InterfaceText source="interface.roll_again_ba2a178a" />
            </Button>
            {selected && (
              <Button variant="outline" onClick={snoozeSelected} disabled={starting || loading}>
                <InterfaceText source="interface.not_now_2c3d6fce" />
              </Button>
            )}
            {selected && (
              <>
                <Button
                  variant="outline"
                  disabled={starting || loading}
                  onClick={() => {
                    setOpen(false);
                    navigate(gameDetailsPath(selected.id));
                  }}
                >
                  <InterfaceText source="interface.view_game_a57efe9a" />
                </Button>
                {selected.status === "owned" && onStartPlaying && (
                  <Button
                    className="sm:ms-auto"
                    onClick={startPlaying}
                    disabled={starting || loading}
                  >
                    {starting ? (
                      <Loader2 className="h-4 w-4 me-2 animate-spin" />
                    ) : (
                      <Gamepad2 className="h-4 w-4 me-2" />
                    )}
                    <InterfaceText source="interface.mark_as_playing_d108203e" />
                  </Button>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
