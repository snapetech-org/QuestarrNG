import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { formatRegionalNumber } from "@/lib/regional-format";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Trash2,
  FolderOpen,
  Loader2,
  Info,
  RefreshCw,
  Search,
  HardDrive,
  AlertTriangle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getSocket } from "@/lib/socket";
import type { RootFolder } from "@shared/schema";
import { FileBrowser } from "./FileBrowser";
import { InterfaceText } from "@/components/InterfaceText";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { ApiErrorDetailText } from "@/components/ApiErrorDetailText";
import { formatInterfaceMessage, useInterfaceLanguage } from "@/lib/interface-locale";

interface ScanProgress {
  rootFolderId: string;
  rootFolderPath: string;
  startedAt: string;
  finishedAt?: string;
  status: "queued" | "running" | "completed" | "failed";
  totalCandidates: number;
  processedCandidates: number;
  matched: number;
  unmatched: number;
  errors: number;
  currentCandidate?: string;
  errorMessage?: string;
  errorMessageI18n?: string | null;
}

interface UnmatchedEntry {
  rootFolderId: string;
  rootFolderPath: string;
  folderName: string;
  absolutePath: string;
  candidates: Array<{
    igdbId: number;
    name: string;
    releaseYear: number | null;
    coverUrl?: string | null;
  }>;
}

interface IgnoredScanFolder {
  id: string;
  rootFolderId: string;
  rootFolderPath?: string | null;
  folderName: string;
  createdAt: string | null;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return (
    formatRegionalNumber(value, { maximumFractionDigits: value >= 10 || unitIndex === 0 ? 0 : 1 }) +
    " " +
    units[unitIndex]
  );
}

// How long to keep polling scan status after starting a scan, until it shows up.
const SCAN_KICKOFF_GRACE_MS = 5000;
const SCAN_STATUS_LABEL_TEXT: Record<string, string> = {
  queued: "Queued",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
};

export function RootFolderDiscovery() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isFileBrowserOpen, setIsFileBrowserOpen] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [newName, setNewName] = useState("");

  const { data: rootFolders = [], isLoading } = useQuery<RootFolder[]>({
    queryKey: ["/api/root-folders"],
  });

  const anyScanning = (progress?: ScanProgress[]) =>
    (progress ?? []).some((p) => p.status === "running" || p.status === "queued");

  // A scan is started fire-and-forget, so the first status fetch after starting
  // one can come back before the server has registered it. Keep polling for a
  // short grace period after each kickoff so that first "running" is not missed.
  const scanKickoffAt = useRef(0);
  const { data: scanProgress = [] } = useQuery<ScanProgress[]>({
    queryKey: ["/api/library/scan/status"],
    refetchInterval: (query) =>
      anyScanning(query.state.data) || Date.now() - scanKickoffAt.current < SCAN_KICKOFF_GRACE_MS
        ? 1500
        : false,
  });

  // The server pushes every progress change, so a scan that starts after the
  // kickoff grace period still shows up and restarts polling.
  useEffect(() => {
    const socket = getSocket();
    const handleScanProgress = (progress: ScanProgress) => {
      queryClient.setQueryData<ScanProgress[]>(["/api/library/scan/status"], (current = []) =>
        current.some((p) => p.rootFolderId === progress.rootFolderId)
          ? current.map((p) => (p.rootFolderId === progress.rootFolderId ? progress : p))
          : [...current, progress]
      );
    };
    socket.on("library-scan-progress", handleScanProgress);
    return () => {
      socket.off("library-scan-progress", handleScanProgress);
    };
  }, [queryClient]);

  const { data: unmatched = [] } = useQuery<UnmatchedEntry[]>({
    queryKey: ["/api/library/scan/unmatched"],
    refetchInterval: anyScanning(scanProgress) ? 1500 : false,
  });
  const { data: ignored = [] } = useQuery<IgnoredScanFolder[]>({
    queryKey: ["/api/library/scan/ignored"],
  });

  // The unmatched list only polls while a scan runs, so its last poll can land
  // before the final folders are queued. Refetch whenever a scan's counts or
  // status change, which also catches the running → completed transition.
  const scanSnapshot = useMemo(
    () =>
      scanProgress
        .map(
          (p) =>
            `${p.rootFolderId}:${p.startedAt}:${p.finishedAt ?? ""}:${p.status}:${p.unmatched}:${p.matched}`
        )
        .join("|"),
    [scanProgress]
  );
  useEffect(() => {
    if (!scanSnapshot) return;
    queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
  }, [scanSnapshot, queryClient]);

  const previousGameProgress = useRef(new Map<string, ScanProgress>());
  useEffect(() => {
    const previous = previousGameProgress.current;
    const refreshGames = scanProgress.some((progress) => {
      const last = previous.get(progress.rootFolderId);
      const sameScan = last?.startedAt === progress.startedAt;
      const gainedMatch = progress.matched > (sameScan ? last.matched : 0);
      // A failed scan can still have persisted game changes before failing.
      const finished = progress.status === "completed" || progress.status === "failed";
      const justFinished =
        finished &&
        (!sameScan || last.status !== progress.status || last.finishedAt !== progress.finishedAt);
      return gainedMatch || justFinished;
    });
    previousGameProgress.current = new Map(scanProgress.map((p) => [p.rootFolderId, p]));
    if (refreshGames) queryClient.invalidateQueries({ queryKey: ["/api/games"] });
  }, [scanProgress, queryClient]);

  const invalidateAll = () => {
    scanKickoffAt.current = Date.now();
    queryClient.invalidateQueries({ queryKey: ["/api/root-folders"] });
    queryClient.invalidateQueries({ queryKey: ["/api/library/scan/status"] });
    queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
  };

  const addMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/root-folders", {
        path: newPath,
        name: newName.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast({
        title: "Root Folder Added",
        description: "Scanning it for games now.",
      });
      setIsDialogOpen(false);
      setNewPath("");
      setNewName("");
      invalidateAll();
    },
    onError: (error: Error) => {
      toast({
        title: "Could Not Add Folder",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiRequest("PATCH", `/api/root-folders/${id}`, { enabled });
    },
    // Enabling a folder starts a scan server-side, so refresh progress too.
    onSuccess: () => invalidateAll(),
  });

  const allowDeleteMutation = useMutation({
    mutationFn: async ({ id, allowDelete }: { id: string; allowDelete: boolean }) => {
      await apiRequest("PATCH", `/api/root-folders/${id}`, { allowDelete });
    },
    onSuccess: (_data, { allowDelete }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/root-folders"] });
      if (allowDelete) {
        toast({
          title: "Deletion Allowed",
          description:
            "Questarr can now delete files in this folder when you remove a game with its files.",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Could Not Update Delete Permission",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const healthCheckMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/root-folders/${id}/health-check`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/root-folders"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/root-folders/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Root Folder Removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/root-folders"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const scanMutation = useMutation({
    mutationFn: async (rootFolderId?: string) => {
      await apiRequest("POST", "/api/library/scan", rootFolderId ? { rootFolderId } : {});
    },
    onSuccess: () => {
      toast({
        title: "Scan Started",
        description: "This can take a while for large folders.",
      });
      invalidateAll();
    },
    onError: (error: Error) => {
      toast({
        title: "Scan Failed to Start",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const matchMutation = useMutation({
    mutationFn: async (vars: { rootFolderId: string; folderName: string; igdbId: number }) => {
      await apiRequest("POST", "/api/library/scan/unmatched/match", vars);
    },
    onSuccess: () => {
      toast({
        title: "Game Matched",
        description: "Added to your library.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Match Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const ignoreMutation = useMutation({
    mutationFn: async (entry: Pick<UnmatchedEntry, "rootFolderId" | "folderName">) => {
      await apiRequest("POST", "/api/library/scan/unmatched/ignore", entry);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/ignored"] });
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/status"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Could Not Ignore Folder",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/library/scan/ignored/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/ignored"] });
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
      queryClient.invalidateQueries({ queryKey: ["/api/library/scan/status"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Could Not Restore Folder",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin" />;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              <InterfaceText source={"interface.discover_existing_games_ea0085f8"} />
            </CardTitle>
            <CardDescription>
              <InterfaceText source={"interface.scan_extra_folders_on_disk_for_gam_9313e3ea"} />
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              disabled={rootFolders.length === 0 || scanMutation.isPending}
              onClick={() => scanMutation.mutate(undefined)}
            >
              <Search className="h-4 w-4" />
              <InterfaceText source={"interface.scan_all_ff8062db"} />
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />{" "}
                  <InterfaceText source={"interface.add_folder_50c646a8"} />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    <InterfaceText source={"interface.add_root_folder_1817ba30"} />
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="root-folder-path">
                      <InterfaceText source={"interface.path_eb66e456"} />
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="root-folder-path"
                        placeholder="/mnt/old-library"
                        data-i18n-placeholder={"/mnt/old-library"}
                        value={newPath}
                        onChange={(e) => setNewPath(e.target.value)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Browse for folder"
                        onClick={() => setIsFileBrowserOpen(true)}
                        data-i18n-aria-label={"interface.browse_for_folder_28fbe714"}
                      >
                        <FolderOpen className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="root-folder-name">
                      <InterfaceText source={"interface.label_optional_e051b6f8"} />
                    </Label>
                    <Input
                      id="root-folder-name"
                      placeholder="Old NAS library"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      data-i18n-placeholder={"interface.old_nas_library_9fdba4b7"}
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={() => addMutation.mutate()}
                    disabled={!newPath.trim() || addMutation.isPending}
                  >
                    {addMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                    <InterfaceText source={"interface.add_root_folder_1817ba30"} />
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription className="text-sm">
            <InterfaceText source={"interface.games_found_here_are_added_as_c9118cc6"} />{" "}
            <strong>
              <InterfaceText source={"interface.owned_e367307e"} />
            </strong>{" "}
            <InterfaceText source={"interface.and_linked_to_their_folder_on_disk_5db670cc"} />{" "}
            <strong>
              <InterfaceText source={"interface.allow_delete_42a78371"} />
            </strong>{" "}
            <InterfaceText source={"interface.for_that_folder_below_with_it_off_7b4b9c66"} />
          </AlertDescription>
        </Alert>

        <FileBrowser
          open={isFileBrowserOpen}
          onOpenChange={setIsFileBrowserOpen}
          onSelect={(path) => {
            setNewPath(path);
            setIsFileBrowserOpen(false);
          }}
          initialPath={newPath || "/"}
          root="/"
          title="Select Root Folder"
          data-i18n-title={"interface.select_root_folder_fea5b901"}
        />

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <InterfaceText source={"interface.path_eb66e456"} />
              </TableHead>
              <TableHead>
                <InterfaceText source={"interface.status_005ef20f"} />
              </TableHead>
              <TableHead>
                <InterfaceText source={"interface.free_space_7d17b1a1"} />
              </TableHead>
              <TableHead className="w-[80px]">
                <InterfaceText source={"interface.enabled_9c86e43e"} />
              </TableHead>
              <TableHead className="w-[110px]">
                <InterfaceText source={"interface.allow_delete_42a78371"} />
              </TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rootFolders.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  <InterfaceText source={"interface.no_root_folders_configured_yet_a9ad4b6b"} />
                </TableCell>
              </TableRow>
            )}
            {rootFolders.map((folder) => {
              const progress = scanProgress.find((p) => p.rootFolderId === folder.id);
              return (
                <TableRow key={folder.id}>
                  <TableCell>
                    <div className="font-mono text-xs">{folder.path}</div>
                    {folder.name && (
                      <div className="text-xs text-muted-foreground">{folder.name}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    {folder.accessible === false ? (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="h-3 w-3" />{" "}
                        <InterfaceText source={"interface.inaccessible_1ad87318"} />
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <InterfaceText source={"interface.accessible_874f483f"} />
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <HardDrive className="h-3.5 w-3.5" />
                      {formatBytes(folder.diskFreeBytes)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={folder.enabled}
                      onCheckedChange={(enabled) =>
                        toggleMutation.mutate({ id: folder.id, enabled })
                      }
                      aria-label={formatInterfaceMessage("interface.enable_path_0220093b", {
                        path: String(folder.path ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.enable_path_0220093b",
                        {
                          path: String(folder.path ?? ""),
                        }
                      )}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={folder.allowDelete}
                      onCheckedChange={(allowDelete) =>
                        allowDeleteMutation.mutate({ id: folder.id, allowDelete })
                      }
                      aria-label={formatInterfaceMessage(
                        "interface.allow_deleting_files_in_path_f384e71d",
                        {
                          path: String(folder.path ?? ""),
                        }
                      )}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.allow_deleting_files_in_path_f384e71d",
                        {
                          path: String(folder.path ?? ""),
                        }
                      )}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={formatInterfaceMessage("interface.scan_path_1e763d0d", {
                          path: String(folder.path ?? ""),
                        })}
                        data-i18n-aria-label={formatInterfaceMessage(
                          "interface.scan_path_1e763d0d",
                          {
                            path: String(folder.path ?? ""),
                          }
                        )}
                        disabled={
                          !folder.enabled ||
                          progress?.status === "running" ||
                          progress?.status === "queued"
                        }
                        onClick={() => scanMutation.mutate(folder.id)}
                      >
                        <Search className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={formatInterfaceMessage(
                          "interface.recheck_health_of_path_40380028",
                          {
                            path: String(folder.path ?? ""),
                          }
                        )}
                        data-i18n-aria-label={formatInterfaceMessage(
                          "interface.recheck_health_of_path_40380028",
                          {
                            path: String(folder.path ?? ""),
                          }
                        )}
                        disabled={healthCheckMutation.isPending}
                        onClick={() => healthCheckMutation.mutate(folder.id)}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={formatInterfaceMessage("interface.delete_path_d1d3ca3f", {
                          path: String(folder.path ?? ""),
                        })}
                        data-i18n-aria-label={formatInterfaceMessage(
                          "interface.delete_path_d1d3ca3f",
                          {
                            path: String(folder.path ?? ""),
                          }
                        )}
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteMutation.mutate(folder.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {scanProgress.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <InterfaceText source={"interface.scan_progress_9e34bd0b"} />
            </p>
            {scanProgress.map((p) => {
              let badgeVariant: "destructive" | "secondary" | "default";
              if (p.status === "failed") {
                badgeVariant = "destructive";
              } else if (p.status === "completed") {
                badgeVariant = "secondary";
              } else {
                badgeVariant = "default";
              }
              const scanStatusLabel = Object.hasOwn(SCAN_STATUS_LABEL_TEXT, p.status)
                ? SCAN_STATUS_LABEL_TEXT[p.status]
                : undefined;

              return (
                <div key={p.rootFolderId} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono">
                      <bdi dir="ltr" lang="und">
                        {p.rootFolderPath}
                      </bdi>
                    </span>
                    <Badge variant={badgeVariant}>
                      {scanStatusLabel ? (
                        <InterfaceText source={scanStatusLabel} />
                      ) : (
                        <bdi lang="und" dir="auto">
                          {p.status}
                        </bdi>
                      )}
                    </Badge>
                  </div>
                  {p.totalCandidates > 0 && (
                    <Progress value={(p.processedCandidates / p.totalCandidates) * 100} />
                  )}
                  <p className="text-xs text-muted-foreground">
                    {p.processedCandidates}/{p.totalCandidates}{" "}
                    <InterfaceText source={"interface.scanned_16cba0ea"} /> {p.matched}{" "}
                    <InterfaceText source={"interface.matched_59209d86"} /> {p.unmatched}{" "}
                    <InterfaceText source={"interface.need_review_1c2fc8de"} /> {p.errors}{" "}
                    <InterfaceText source={"interface.errors_fa17ba86"} />
                    {p.currentCandidate && p.status === "running" && (
                      <>
                        {" "}
                        <InterfaceText source={"interface.currently_82bbd402"} />{" "}
                        <bdi dir="auto" lang="und">
                          {p.currentCandidate}
                        </bdi>
                      </>
                    )}
                  </p>
                  {p.errorMessage && (
                    <p className="text-xs text-destructive">
                      <ApiErrorDetailText
                        source={p.errorMessage}
                        metadata={p.errorMessageI18n}
                        legacyApiFallback={false}
                      />
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {unmatched.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <InterfaceText source={"interface.needs_review_527986ce"} />
              {unmatched.length})
            </p>
            {unmatched.map((entry) => (
              <UnmatchedEntryCard
                key={`${entry.rootFolderId}:${entry.folderName}`}
                entry={entry}
                matchPending={matchMutation.isPending}
                ignorePending={ignoreMutation.isPending}
                onMatch={(igdbId) =>
                  matchMutation.mutate({
                    rootFolderId: entry.rootFolderId,
                    folderName: entry.folderName,
                    igdbId,
                  })
                }
                onIgnore={() =>
                  ignoreMutation.mutate({
                    rootFolderId: entry.rootFolderId,
                    folderName: entry.folderName,
                  })
                }
              />
            ))}
          </div>
        )}

        {ignored.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <InterfaceText source={"interface.ignored_folders_a63a1c10"} />
              {ignored.length})
            </p>
            {ignored.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{entry.folderName}</p>
                  {entry.rootFolderPath && (
                    <p className="text-xs text-muted-foreground">{entry.rootFolderPath}</p>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={restoreMutation.isPending}
                  aria-label={`Restore ${entry.folderName} to Needs Review`}
                  data-i18n-aria-label={`Restore ${entry.folderName} to Needs Review`}
                  onClick={() => restoreMutation.mutate(entry.id)}
                >
                  <InterfaceText source={"interface.restore_to_needs_review_c07abb1d"} />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface UnmatchedEntryCardProps {
  entry: UnmatchedEntry;
  matchPending: boolean;
  ignorePending: boolean;
  onMatch: (igdbId: number) => void;
  onIgnore: () => void;
}

/**
 * One folder awaiting review: pick one of the scan's IGDB guesses, or search
 * IGDB under another name when none of them is the right game.
 */
function UnmatchedEntryCard({
  entry,
  matchPending,
  ignorePending,
  onMatch,
  onIgnore,
}: UnmatchedEntryCardProps) {
  const { toast } = useToast();
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  const queryClient = useQueryClient();
  const searchId = useId();
  const [query, setQuery] = useState("");

  const searchMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/library/scan/unmatched/search", {
        rootFolderId: entry.rootFolderId,
        folderName: entry.folderName,
        query: name,
      });
      return (await res.json()) as UnmatchedEntry["candidates"];
    },
    onSuccess: (candidates) => {
      queryClient.setQueryData<UnmatchedEntry[]>(["/api/library/scan/unmatched"], (current = []) =>
        current.map((e) =>
          e.rootFolderId === entry.rootFolderId && e.folderName === entry.folderName
            ? { ...e, candidates }
            : e
        )
      );
    },
    onError: (error: Error) => {
      toast({
        title: "Search Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = query.trim();
    if (name) searchMutation.mutate(name);
  };

  return (
    <div className="rounded-md border p-3 space-y-2">
      <p className="text-sm font-medium">
        <bdi dir="auto" lang="und">
          {entry.folderName}
        </bdi>
      </p>
      <p className="text-xs text-muted-foreground font-mono">
        <bdi dir="ltr" lang="und">
          {entry.absolutePath}
        </bdi>
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={ignorePending}
        aria-label={`Ignore ${entry.folderName}`}
        data-i18n-aria-label={`Ignore ${entry.folderName}`}
        onClick={onIgnore}
      >
        <InterfaceText source={"interface.ignore_c4542563"} />
      </Button>
      {entry.candidates.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          <InterfaceText
            source={
              searchMutation.isSuccess ? "No IGDB matches for that name." : "No IGDB matches found."
            }
          />
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {entry.candidates.map((c) => (
            <Button
              key={c.igdbId}
              variant="outline"
              size="sm"
              disabled={matchPending}
              onClick={() => onMatch(c.igdbId)}
            >
              {c.coverUrl && <CandidateCover src={c.coverUrl} name={c.name} />}
              {c.name}
              {c.releaseYear ? ` (${c.releaseYear})` : ""}
            </Button>
          ))}
        </div>
      )}
      <form className="flex gap-2" onSubmit={handleSearch}>
        <Label
          htmlFor={searchId}
          className="sr-only"
          lang={languageFor("interface.search_igdb_for_name_44a43523")}
          dir={directionFor("interface.search_igdb_for_name_44a43523")}
        >
          {formatInterfaceMessage("interface.search_igdb_for_name_44a43523", {
            name: entry.folderName,
          })}
        </Label>
        <Input
          id={searchId}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("interface.not_listed_search_igdb_by_name_a6670652")}
          data-i18n-placeholder={t("interface.not_listed_search_igdb_by_name_a6670652")}
          lang={languageFor("interface.not_listed_search_igdb_by_name_a6670652")}
          dir={directionFor("interface.not_listed_search_igdb_by_name_a6670652")}
          className="h-9"
        />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          className="h-9 shrink-0"
          disabled={!query.trim() || searchMutation.isPending}
        >
          {searchMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          <span
            className="ms-1"
            lang={languageFor("navigation.search")}
            dir={directionFor("navigation.search")}
          >
            {t("navigation.search")}
          </span>
        </Button>
      </form>
    </div>
  );
}

function CandidateCover({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span aria-hidden="true" className="me-2 inline-flex h-8 w-6 items-center justify-center">
      ?
    </span>
  ) : (
    <img
      src={src}
      alt=""
      data-i18n-alt={""}
      className="me-2 inline-block h-8 w-6 rounded object-cover"
      onError={() => setFailed(true)}
      data-cover-for={name}
    />
  );
}
