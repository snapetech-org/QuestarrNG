import type { ServiceMessageDescriptor } from "@shared/service-messages";
import { getDownloadStatusSource } from "@/lib/download-status-locale";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import {
  formatRegionalNumber,
  formatRegionalPercent,
  useRegionalPreference,
} from "@/lib/regional-format";
import {
  getInterfaceCollator,
  getInterfaceLanguageDirection,
  useInterfaceLanguage,
  formatInterfaceMessage,
} from "@/lib/interface-locale";
import { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiFetch, throwIfResNotOk } from "@/lib/queryClient";
import {
  formatBytes,
  formatSpeed,
  formatETA,
  getStatusBadgeVariant,
  filterDownloadsByStatus,
  shouldShowSpeedBadge,
  shouldShowETABadge,
  shouldShowRatioBadge,
  shouldShowSizeBadge,
  shouldShowPeersBadge,
  shouldShowTorrentMetrics,
  shouldShowUsenetMetrics,
  shouldShowRepairStatus,
  shouldShowUnpackStatus,
  formatRepairStatus,
  formatUnpackStatus,
  formatAge,
  getDownloadTypeColor,
  type DownloadStatusType,
  type DownloadType,
} from "@/lib/downloads-utils";
import type { DownloadStatus } from "@shared/schema";
import {
  Play,
  Pause,
  Trash2,
  MoreHorizontal,
  RefreshCw,
  Info,
  Download,
  Newspaper,
  Tag,
  ScanLine,
  Link2,
  Search,
  X,
  ArrowUp,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import DownloadDetailsModal from "@/components/DownloadDetailsModal";
import { InterfaceText } from "@/components/InterfaceText";

const ClaimDownloadModal = lazy(() => import("@/components/ClaimDownloadModal"));
const ClaimBatchModal = lazy(() => import("@/components/ClaimBatchModal"));

type DownloadListItem = DownloadStatus &
  Required<Pick<DownloadStatus, "downloaderId" | "downloaderName">>;

interface DownloaderError {
  downloaderId: string;
  downloaderName: string;
  error: string;
  errorI18n?: ServiceMessageDescriptor | null;
}

interface DownloadsResponse {
  downloads: DownloadListItem[];
  errors: DownloaderError[];
}

const ACTIVE_DOWNLOAD_STATUSES: DownloadStatusType[] = [
  "downloading",
  "paused",
  "repairing",
  "unpacking",
];

const STATUS_ORDER: DownloadStatusType[] = [
  "downloading",
  "repairing",
  "unpacking",
  "seeding",
  "completed",
  "completed_pending_import",
  "manual_review_required",
  "imported",
  "paused",
  "error",
];

const STATUS_COLORS: Record<DownloadStatusType, string> = {
  downloading: "text-blue-400",
  seeding: "text-green-400",
  completed: "text-green-600",
  paused: "text-yellow-400",
  error: "text-red-400",
  repairing: "text-orange-400",
  unpacking: "text-purple-400",
  completed_pending_import: "text-blue-400",
  manual_review_required: "text-yellow-400",
  imported: "text-green-600",
};

function DownloadStatusText({ status }: { status: string }) {
  const source = getDownloadStatusSource(status);
  return source === status ? (
    <span lang="und" dir="auto">
      {status}
    </span>
  ) : (
    <InterfaceText source={source} />
  );
}

export default function Downloads() {
  const regionalPreference = useRegionalPreference();
  const { language: interfaceLanguage, t } = useInterfaceLanguage();
  const { toast } = useToast();
  const hasShownErrorsRef = useRef<Set<string>>(new Set());
  const [selectedDownload, setSelectedDownload] = useState<DownloadListItem | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<DownloadStatusType | "all">("all");
  const [typeFilter, setTypeFilter] = useState<DownloadType | "all">("all");
  const [questarrFilter, setQuestarrFilter] = useState<"all" | "questarr">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [claimTarget, setClaimTarget] = useState<DownloadListItem | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const {
    data: downloadsData,
    isLoading,
    refetch,
  } = useQuery<DownloadsResponse>({
    queryKey: ["/api/downloads"],
    refetchInterval: 30_000,
  });

  const { data: importConfig } = useQuery<{ enablePostProcessing: boolean }>({
    queryKey: ["/api/imports/config"],
  });

  const downloads = useMemo(() => downloadsData?.downloads || [], [downloadsData?.downloads]);

  // Memoize errors to avoid recreating array on every render
  const errors = useMemo(() => downloadsData?.errors || [], [downloadsData?.errors]);

  // Filter downloads based on selected status and type
  const filteredDownloads = useMemo(() => {
    // ⚡ Bolt: Consolidated multiple array traversals into a single pass to optimize render performance
    const filtered: typeof downloads = [];
    const lowerQuery = searchQuery?.toLowerCase() || "";

    const statusFiltered = filterDownloadsByStatus(downloads, statusFilter);

    for (const d of statusFiltered) {
      // Type filter
      if (typeFilter !== "all" && (d.downloadType || "torrent") !== typeFilter) {
        continue;
      }

      // Questarr filter
      if (questarrFilter === "questarr" && !d.trackedByQuestarr) {
        continue;
      }

      // Search filter
      if (lowerQuery && !d.name.toLowerCase().includes(lowerQuery)) {
        continue;
      }

      filtered.push(d);
    }

    return filtered;
  }, [downloads, statusFilter, typeFilter, questarrFilter, searchQuery]);

  // Collect unique active category filters from downloaders for the banner
  const categoryBannerEntries = useMemo(() => {
    const seen = new Map<string, { name: string; category: string }>(); // downloaderId → {name, category}
    for (const d of downloads) {
      if (d.downloaderCategory && !seen.has(d.downloaderId)) {
        seen.set(d.downloaderId, { name: d.downloaderName, category: d.downloaderCategory });
      }
    }
    return Array.from(seen.values());
  }, [downloads]);

  // Show toast notifications for downloader errors
  // Only show each error once per session to avoid spam
  useEffect(() => {
    if (errors.length === 0) {
      hasShownErrorsRef.current = new Set();
    } else {
      const currentErrorKeys = new Set(errors.map((e) => `${e.downloaderId}-${e.error}`));
      // Remove resolved errors from tracking
      Array.from(hasShownErrorsRef.current).forEach((key) => {
        if (!currentErrorKeys.has(key)) {
          hasShownErrorsRef.current.delete(key);
        }
      });
      // Show new errors
      errors.forEach((error) => {
        const errorKey = `${error.downloaderId}-${error.error}`;
        if (!hasShownErrorsRef.current.has(errorKey)) {
          toast({
            title: (language) =>
              formatInterfaceMessage(
                "interface.downloader_error_downloadername_4342528e",
                { downloaderName: String(error.downloaderName ?? "") },
                language
              ),
            description: <ServiceMessageText message={error.error} metadata={error.errorI18n} />,
            variant: "destructive",
          });
          hasShownErrorsRef.current.add(errorKey);
        }
      });
    }
  }, [errors, toast]);

  const handleShowDetails = (download: DownloadListItem) => {
    setSelectedDownload(download);
    setDetailsModalOpen(true);
  };

  const invalidateDownloadCaches = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/downloads"] });
    queryClient.invalidateQueries({ queryKey: ["/api/downloads/summary"] });
  };

  const pauseMutation = useMutation({
    mutationFn: async ({
      downloaderId,
      downloadId,
    }: {
      downloaderId: string;
      downloadId: string;
    }) => {
      const response = await apiFetch(
        `/api/downloaders/${downloaderId}/downloads/${downloadId}/pause`,
        { method: "POST" }
      );
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: "Download paused" });
        invalidateDownloadCaches();
      } else {
        toast({
          title: result.message ? (
            <ServiceMessageText message={result.message} metadata={result} />
          ) : (
            "Failed to pause download"
          ),
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to pause download", variant: "destructive" });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async ({
      downloaderId,
      downloadId,
    }: {
      downloaderId: string;
      downloadId: string;
    }) => {
      const response = await apiFetch(
        `/api/downloaders/${downloaderId}/downloads/${downloadId}/resume`,
        { method: "POST" }
      );
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: "Download resumed" });
        invalidateDownloadCaches();
      } else {
        toast({
          title: result.message ? (
            <ServiceMessageText message={result.message} metadata={result} />
          ) : (
            "Failed to resume download"
          ),
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to resume download", variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async ({
      downloaderId,
      downloadId,
      deleteFiles,
    }: {
      downloaderId: string;
      downloadId: string;
      deleteFiles: boolean;
    }) => {
      const response = await apiFetch(
        `/api/downloaders/${downloaderId}/downloads/${downloadId}?deleteFiles=${deleteFiles}`,
        { method: "DELETE" }
      );
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: "Download removed" });
        invalidateDownloadCaches();
      } else {
        toast({
          title: result.message ? (
            <ServiceMessageText message={result.message} metadata={result} />
          ) : (
            "Failed to remove download"
          ),
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to remove download", variant: "destructive" });
    },
  });

  const handlePause = (download: DownloadListItem) => {
    pauseMutation.mutate({
      downloaderId: download.downloaderId,
      downloadId: download.id,
    });
  };

  const handleResume = (download: DownloadListItem) => {
    resumeMutation.mutate({
      downloaderId: download.downloaderId,
      downloadId: download.id,
    });
  };

  const handleRemove = (download: DownloadListItem, deleteFiles = false) => {
    removeMutation.mutate({
      downloaderId: download.downloaderId,
      downloadId: download.id,
      deleteFiles,
    });
  };

  // Group downloads by downloader for the summary section
  const downloaderSummaries = useMemo(() => {
    const map = new Map<
      string,
      { name: string; counts: Partial<Record<DownloadStatusType, number>> }
    >();
    for (const d of filteredDownloads) {
      if (!map.has(d.downloaderId)) {
        map.set(d.downloaderId, { name: d.downloaderName, counts: {} });
      }
      const entry = map.get(d.downloaderId)!;
      entry.counts[d.status] = (entry.counts[d.status] ?? 0) + 1;
    }
    const collator = getInterfaceCollator(interfaceLanguage);
    return Array.from(map.values()).sort((a, b) => collator.compare(a.name, b.name));
  }, [filteredDownloads, interfaceLanguage]);

  if (isLoading) {
    return (
      <div className="h-full overflow-auto p-4 md:p-6" data-testid="loading-downloads">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-8 w-8 md:w-24" />
        </div>
        {/* Filter row */}
        <div className="flex gap-3 mb-6">
          <Skeleton className="h-10 md:h-8 w-full md:w-48" />
          <Skeleton className="h-8 w-48 hidden md:block" />
        </div>
        {/* Download cards */}
        {[0, 1, 2].map((i) => (
          <div key={i} className="mb-4 rounded-lg border bg-card p-4 md:p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1 space-y-2 me-4">
                <Skeleton className="h-5 w-3/4" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-16" />
                </div>
              </div>
              <Skeleton className="h-8 w-8 shrink-0" />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="h-3.5 w-10" />
              </div>
              <Skeleton className="h-2 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4 md:p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            <InterfaceText source={"navigation.downloads"} />
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            <InterfaceText source={"interface.monitor_and_manage_active_download_bc75a062"} />
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          data-testid="button-refresh"
          aria-label="Refresh downloads"
          data-i18n-aria-label={"interface.refresh_downloads_ddf19595"}
        >
          <RefreshCw className="h-4 w-4 md:me-2" />
          <span className="hidden md:inline">
            <InterfaceText source={"interface.refresh_0815aad4"} />
          </span>
        </Button>
      </div>

      {/* Per-downloader summary */}
      {downloaderSummaries.length > 0 && (
        <div className="flex gap-3 mb-6 overflow-x-auto pb-1 md:flex-wrap md:pb-0">
          {downloaderSummaries.map((dl) => (
            <div
              key={dl.name}
              className="flex items-center gap-3 px-4 py-2 rounded-lg border bg-card text-sm shrink-0"
            >
              <span className="font-medium shrink-0">{dl.name}</span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {STATUS_ORDER.filter((s) => (dl.counts[s] ?? 0) > 0).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`flex items-center gap-1 hover:underline transition-colors ${STATUS_COLORS[s]}`}
                    aria-label={formatInterfaceMessage("interface.filter_by_s_1aabcf5d", {
                      s: String(s ?? ""),
                    })}
                    data-i18n-aria-label={"interface.filter_by_s_1aabcf5d"}
                    data-i18n-aria-label-values={JSON.stringify({ s: String(s ?? "") })}
                  >
                    <span className="font-semibold">{dl.counts[s]}</span>
                    <span className="text-muted-foreground">
                      <DownloadStatusText status={s} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filter row */}
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:gap-6 mb-6">
        <div className="relative w-full md:w-auto">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter downloads..."
            className="ps-9 h-10 md:h-8 w-full md:w-48 text-sm"
            aria-label="Filter downloads"
            data-i18n-placeholder={"interface.filter_downloads_49190b0c"}
            data-i18n-aria-label={"interface.filter_downloads_5e20d82e"}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
              data-i18n-aria-label={"interface.clear_search_5a13e946"}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="hidden md:block text-xs font-medium text-muted-foreground uppercase tracking-wider shrink-0">
            <InterfaceText source={"interface.status_005ef20f"} />
          </span>
          <Tabs
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as DownloadStatusType | "all")}
            aria-label="Filter downloads by status"
            data-i18n-aria-label={"interface.filter_downloads_by_status_af79226b"}
          >
            <TabsList data-testid="filter-tabs">
              <TabsTrigger value="all" data-testid="filter-all">
                <InterfaceText source={"interface.all_75afe364"} />
              </TabsTrigger>
              <TabsTrigger
                value="downloading"
                className="flex items-center gap-1"
                data-testid="filter-downloading"
              >
                <Download className="h-3 w-3" />
                <span className="md:hidden">
                  <InterfaceText source={"interface.dl_44ce8b8d"} />
                </span>
                <span className="hidden md:inline">
                  <InterfaceText source={"interface.downloading_8d063a47"} />
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="seeding"
                className="flex items-center gap-1"
                data-testid="filter-seeding"
              >
                <ArrowUp className="h-3 w-3" />
                <span className="md:hidden">
                  <InterfaceText source={"interface.seed_d07208cc"} />
                </span>
                <span className="hidden md:inline">
                  <InterfaceText source={"interface.seeding_94df1b6c"} />
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="completed"
                className="flex items-center gap-1"
                data-testid="filter-completed"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span className="md:hidden">
                  <InterfaceText source={"interface.done_8dd31791"} />
                </span>
                <span className="hidden md:inline">
                  <InterfaceText source={"interface.completed_ec88aab2"} />
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="paused"
                className="flex items-center gap-1"
                data-testid="filter-paused"
              >
                <Pause className="h-3 w-3" />
                <span className="hidden md:inline">
                  <InterfaceText source={"interface.paused_de281feb"} />
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="error"
                className="flex items-center gap-1"
                data-testid="filter-error"
              >
                <AlertCircle className="h-3 w-3" />
                <span className="hidden md:inline">
                  <InterfaceText source={"interface.error_f38d9cf1"} />
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:contents">
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-xs font-medium text-muted-foreground uppercase tracking-wider shrink-0">
              <InterfaceText source={"interface.protocol_4a57ebd5"} />
            </span>
            <Tabs
              value={typeFilter}
              onValueChange={(value) => setTypeFilter(value as DownloadType | "all")}
              aria-label="Filter downloads by protocol"
              data-i18n-aria-label={"interface.filter_downloads_by_protocol_4a8ac4b1"}
            >
              <TabsList>
                <TabsTrigger value="all">
                  <InterfaceText source={"interface.all_75afe364"} />
                </TabsTrigger>
                <TabsTrigger value="torrent">
                  <span className="md:hidden">
                    <InterfaceText source={"interface.tor_0b9b7702"} />
                  </span>
                  <span className="hidden md:inline">
                    <InterfaceText source={"interface.torrents_ada0d0e2"} />
                  </span>
                </TabsTrigger>
                <TabsTrigger value="usenet">
                  <span className="md:hidden">
                    <InterfaceText source={"interface.nzb_67be7e69"} />
                  </span>
                  <span className="hidden md:inline">
                    <InterfaceText source={"interface.usenet_d2d3d95f"} />
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <Button
            variant={questarrFilter === "questarr" ? "default" : "outline"}
            size="sm"
            className="flex items-center gap-1.5 h-10 md:h-8"
            onClick={() => setQuestarrFilter((v) => (v === "questarr" ? "all" : "questarr"))}
            aria-label={
              questarrFilter === "questarr" ? "Show all downloads" : "Show Questarr downloads only"
            }
            data-i18n-aria-label={
              questarrFilter === "questarr" ? "Show all downloads" : "Show Questarr downloads only"
            }
            aria-pressed={questarrFilter === "questarr"}
            data-testid="filter-source-questarr"
          >
            <Download className="h-3 w-3" />
            <InterfaceText source={"interface.questarr_only_6dac39f2"} />
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setBatchModalOpen(true)}
            className="ms-auto flex items-center gap-2"
            aria-label="Scan unlinked downloads"
            data-i18n-aria-label={"interface.scan_unlinked_downloads_a242621b"}
          >
            <ScanLine className="h-4 w-4" />
            <span className="sm:hidden">
              <InterfaceText source={"interface.scan_6d148508"} />
            </span>
            <span className="hidden sm:inline">
              <InterfaceText source={"interface.scan_unlinked_045cf3be"} />
            </span>
          </Button>
        </div>
      </div>

      {/* Category filter banner */}
      {categoryBannerEntries.length > 0 && (
        <div
          className="flex items-center gap-2 mb-4 px-3 py-2 rounded-md bg-muted/50 text-muted-foreground text-sm"
          data-testid="category-filter-banner"
          role="status"
          aria-live="polite"
        >
          <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <InterfaceText source={"interface.category_filter_active_415789cd"} />{" "}
            {categoryBannerEntries.map(({ name, category }) => `${name}: "${category}"`).join(", ")}
          </span>
        </div>
      )}

      <div className="grid gap-4">
        {filteredDownloads.length > 0 ? (
          filteredDownloads.map((download) => (
            <Card
              key={`${download.downloaderId}-${download.id}`}
              data-testid={`card-download-${download.id}`}
            >
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base sm:text-lg leading-tight line-clamp-2 sm:line-clamp-none wrap-anywhere">
                      {download.name}
                    </CardTitle>
                    <CardDescription className="mt-2">
                      {/* Mobile: status + type + the most relevant active metric */}
                      <div className="flex flex-wrap gap-1.5 sm:hidden">
                        {download.downloadSpeed !== undefined &&
                          shouldShowSpeedBadge(download.downloadSpeed) && (
                            <Badge variant="outline">↓ {formatSpeed(download.downloadSpeed)}</Badge>
                          )}
                        {download.eta !== undefined && shouldShowETABadge(download.eta) && (
                          <Badge variant="outline">{formatETA(download.eta)}</Badge>
                        )}
                        {!shouldShowSpeedBadge(download.downloadSpeed) &&
                          download.size !== undefined &&
                          shouldShowSizeBadge(download.size) && (
                            <Badge variant="outline">{formatBytes(download.size)}</Badge>
                          )}
                        {!shouldShowSpeedBadge(download.downloadSpeed) &&
                          download.ratio !== undefined &&
                          shouldShowRatioBadge(download.ratio) &&
                          shouldShowTorrentMetrics(download) && (
                            <Badge variant="outline">
                              {formatRegionalNumber(download.ratio, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </Badge>
                          )}
                        <Badge
                          variant={getStatusBadgeVariant(download.status)}
                          className="capitalize"
                          aria-label={formatInterfaceMessage("interface.status_status_949ac3b3", {
                            status: t(getDownloadStatusSource(download.status)),
                          })}
                          data-i18n-aria-label={formatInterfaceMessage(
                            "interface.status_status_949ac3b3",
                            {
                              status: t(getDownloadStatusSource(download.status)),
                            }
                          )}
                        >
                          <DownloadStatusText status={download.status} />
                        </Badge>
                        <Badge
                          className={`text-xs border-none ${getDownloadTypeColor(download.downloadType || "torrent")}`}
                        >
                          {download.downloadType === "usenet" ? (
                            <InterfaceText source={"interface.nzb_67be7e69"} />
                          ) : (
                            <InterfaceText source={"interface.torrent_eb9280a5"} />
                          )}
                        </Badge>
                      </div>
                      {/* Desktop: full badge list */}
                      <div className="hidden sm:flex flex-wrap gap-2 items-center">
                        <Badge
                          variant={getStatusBadgeVariant(download.status)}
                          className="capitalize"
                          data-testid={`badge-status-${download.id}`}
                          aria-label={formatInterfaceMessage("interface.status_status_949ac3b3", {
                            status: t(getDownloadStatusSource(download.status)),
                          })}
                          data-i18n-aria-label={formatInterfaceMessage(
                            "interface.status_status_949ac3b3",
                            {
                              status: t(getDownloadStatusSource(download.status)),
                            }
                          )}
                        >
                          <DownloadStatusText status={download.status} />
                        </Badge>
                        <Badge
                          variant="outline"
                          className="capitalize"
                          data-testid={`badge-downloader-${download.id}`}
                          aria-label={formatInterfaceMessage(
                            "interface.downloader_downloadername_c71397a8",
                            {
                              downloaderName: String(download.downloaderName ?? ""),
                            }
                          )}
                          data-i18n-aria-label={formatInterfaceMessage(
                            "interface.downloader_downloadername_c71397a8",
                            {
                              downloaderName: String(download.downloaderName ?? ""),
                            }
                          )}
                        >
                          {download.downloaderName}
                        </Badge>
                        {/* Download Type Badge */}
                        <Badge
                          className={`text-xs border-none ${getDownloadTypeColor(download.downloadType || "torrent")}`}
                          data-testid={`badge-type-${download.id}`}
                        >
                          {download.downloadType === "usenet" ? (
                            <>
                              <Newspaper className="h-3 w-3 me-1" />
                              <InterfaceText source={"interface.usenet_301f2fbf"} />
                            </>
                          ) : (
                            <>
                              <Download className="h-3 w-3 me-1" />
                              <InterfaceText source={"interface.torrent_c9da8ee5"} />
                            </>
                          )}
                        </Badge>
                        {shouldShowSizeBadge(download.size) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-size-${download.id}`}
                            aria-label={formatInterfaceMessage(
                              "interface.downloaded_size_of_size2_d3e68289",
                              {
                                size: String(formatBytes(download.downloaded || 0) ?? ""),
                                size2: String(formatBytes(download.size!) ?? ""),
                              }
                            )}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.downloaded_size_of_size2_d3e68289",
                              {
                                size: String(formatBytes(download.downloaded || 0) ?? ""),
                                size2: String(formatBytes(download.size!) ?? ""),
                              }
                            )}
                          >
                            {formatBytes(download.downloaded || 0)} / {formatBytes(download.size!)}
                          </Badge>
                        )}
                        {/* Usenet-specific: Repair Status */}
                        {shouldShowRepairStatus(download) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-repair-${download.id}`}
                            aria-label={formatInterfaceMessage("interface.repair_status_8bc6569c", {
                              status: t(formatRepairStatus(download.repairStatus!)),
                            })}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.repair_status_8bc6569c",
                              {
                                status: t(formatRepairStatus(download.repairStatus!)),
                              }
                            )}
                          >
                            <InterfaceText source="interface.repair_7710e6aa" />{" "}
                            <InterfaceText source={formatRepairStatus(download.repairStatus!)} />
                          </Badge>
                        )}
                        {/* Usenet-specific: Unpack Status */}
                        {shouldShowUnpackStatus(download) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-unpack-${download.id}`}
                            aria-label={formatInterfaceMessage("interface.unpack_status_66433ae7", {
                              status: t(formatUnpackStatus(download.unpackStatus!)),
                            })}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.unpack_status_66433ae7",
                              {
                                status: t(formatUnpackStatus(download.unpackStatus!)),
                              }
                            )}
                          >
                            <InterfaceText source="interface.unpack_8a18984b" />{" "}
                            <InterfaceText source={formatUnpackStatus(download.unpackStatus!)} />
                          </Badge>
                        )}
                        {shouldShowSpeedBadge(download.downloadSpeed) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-download-speed-${download.id}`}
                            aria-label={formatInterfaceMessage(
                              "interface.download_speed_value_2c5a1835",
                              {
                                value: String(formatSpeed(download.downloadSpeed!) ?? ""),
                              }
                            )}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.download_speed_value_2c5a1835",
                              {
                                value: String(formatSpeed(download.downloadSpeed!) ?? ""),
                              }
                            )}
                          >
                            ↓ {formatSpeed(download.downloadSpeed!)}
                          </Badge>
                        )}
                        {shouldShowSpeedBadge(download.uploadSpeed) &&
                          shouldShowTorrentMetrics(download) && (
                            <Badge
                              variant="outline"
                              data-testid={`badge-upload-speed-${download.id}`}
                              aria-label={formatInterfaceMessage(
                                "interface.upload_speed_value_4f019642",
                                {
                                  value: String(formatSpeed(download.uploadSpeed!) ?? ""),
                                }
                              )}
                              data-i18n-aria-label={formatInterfaceMessage(
                                "interface.upload_speed_value_4f019642",
                                {
                                  value: String(formatSpeed(download.uploadSpeed!) ?? ""),
                                }
                              )}
                            >
                              ↑ {formatSpeed(download.uploadSpeed!)}
                            </Badge>
                          )}
                        {shouldShowETABadge(download.eta) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-eta-${download.id}`}
                            aria-label={formatInterfaceMessage(
                              "interface.estimated_time_remaining_value_07a00335",
                              { value: String(formatETA(download.eta!) ?? "") }
                            )}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.estimated_time_remaining_value_07a00335",
                              { value: String(formatETA(download.eta!) ?? "") }
                            )}
                          >
                            <InterfaceText source={"interface.eta_2ffd33c7"} />{" "}
                            {formatETA(download.eta!)}
                          </Badge>
                        )}
                        {/* Torrent-specific: Peers */}
                        {shouldShowPeersBadge(download.seeders) &&
                          shouldShowTorrentMetrics(download) && (
                            <Badge
                              variant="outline"
                              data-testid={`badge-peers-${download.id}`}
                              aria-label={formatInterfaceMessage(
                                "interface.seeders_seeders_value_leechers_2f904bab",
                                {
                                  seeders: String(download.seeders ?? ""),
                                  value: String((download.leechers || 0) ?? ""),
                                }
                              )}
                              data-i18n-aria-label={formatInterfaceMessage(
                                "interface.seeders_seeders_value_leechers_2f904bab",
                                {
                                  seeders: String(download.seeders ?? ""),
                                  value: String((download.leechers || 0) ?? ""),
                                }
                              )}
                            >
                              {download.seeders}↑ / {download.leechers || 0}↓
                            </Badge>
                          )}
                        {/* Usenet-specific: Age */}
                        {download.age !== undefined && shouldShowUsenetMetrics(download) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-age-${download.id}`}
                            aria-label={formatInterfaceMessage("interface.age_age_75686829", {
                              age: String(
                                formatAge(download.age, interfaceLanguage, regionalPreference) ?? ""
                              ),
                            })}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.age_age_75686829",
                              {
                                age: String(
                                  formatAge(download.age, interfaceLanguage, regionalPreference) ??
                                    ""
                                ),
                              }
                            )}
                          >
                            <InterfaceText source={"interface.age_d0f33c72"} />{" "}
                            <span
                              lang={interfaceLanguage}
                              dir={getInterfaceLanguageDirection(interfaceLanguage)}
                            >
                              {formatAge(download.age, interfaceLanguage, regionalPreference)}
                            </span>
                          </Badge>
                        )}
                        {/* Usenet-specific: Grabs */}
                        {download.grabs !== undefined && shouldShowUsenetMetrics(download) && (
                          <Badge
                            variant="outline"
                            data-testid={`badge-grabs-${download.id}`}
                            aria-label={formatInterfaceMessage("interface.grabs_grabs_6bfa9677", {
                              grabs: String(download.grabs ?? ""),
                            })}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.grabs_grabs_6bfa9677",
                              {
                                grabs: String(download.grabs ?? ""),
                              }
                            )}
                          >
                            {download.grabs} <InterfaceText source={"interface.grabs_b24adba4"} />
                          </Badge>
                        )}
                        {shouldShowRatioBadge(download.ratio) &&
                          shouldShowTorrentMetrics(download) && (
                            <Badge
                              variant="outline"
                              data-testid={`badge-ratio-${download.id}`}
                              aria-label={formatInterfaceMessage(
                                "interface.share_ratio_value_face49ce",
                                {
                                  value: String(
                                    formatRegionalNumber(
                                      download.ratio ?? 0,
                                      { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                                      regionalPreference
                                    ) ?? ""
                                  ),
                                }
                              )}
                              data-i18n-aria-label={formatInterfaceMessage(
                                "interface.share_ratio_value_face49ce",
                                {
                                  value: String(
                                    formatRegionalNumber(
                                      download.ratio ?? 0,
                                      { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                                      regionalPreference
                                    ) ?? ""
                                  ),
                                }
                              )}
                            >
                              <InterfaceText source={"interface.ratio_f399df3a"} />{" "}
                              {formatRegionalNumber(
                                download.ratio ?? 0,
                                {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                },
                                regionalPreference
                              )}
                            </Badge>
                          )}
                        {importConfig?.enablePostProcessing && download.gameStatus === "owned" && (
                          <Badge
                            className="text-xs bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            data-testid={`badge-imported-${download.id}`}
                            aria-label="Files have been imported to your library"
                            title="Files have been imported to your library"
                            data-i18n-aria-label={
                              "interface.files_have_been_imported_to_your_l_172a9e7f"
                            }
                            data-i18n-title={
                              "interface.files_have_been_imported_to_your_l_172a9e7f"
                            }
                          >
                            <InterfaceText source={"interface.imported_d89d4365"} />
                          </Badge>
                        )}
                      </div>
                    </CardDescription>
                  </div>
                  <div className="flex items-center space-x-2 ms-4 shrink-0">
                    {ACTIVE_DOWNLOAD_STATUSES.includes(download.status) && (
                      <>
                        {download.status === "paused" ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="icon"
                                aria-label={formatInterfaceMessage(
                                  "interface.resume_value_bc003aeb",
                                  {
                                    value: String((download.name || "download") ?? ""),
                                  }
                                )}
                                data-i18n-aria-label={formatInterfaceMessage(
                                  "interface.resume_value_bc003aeb",
                                  {
                                    value: String((download.name || "download") ?? ""),
                                  }
                                )}
                                onClick={() => handleResume(download)}
                                disabled={resumeMutation.isPending}
                                data-testid={`button-resume-${download.id}`}
                              >
                                <Play className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>
                                <InterfaceText source={"interface.resume_454d1d8a"} />
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="icon"
                                aria-label={formatInterfaceMessage(
                                  "interface.pause_value_f8941440",
                                  {
                                    value: String((download.name || "download") ?? ""),
                                  }
                                )}
                                data-i18n-aria-label={formatInterfaceMessage(
                                  "interface.pause_value_f8941440",
                                  {
                                    value: String((download.name || "download") ?? ""),
                                  }
                                )}
                                onClick={() => handlePause(download)}
                                disabled={pauseMutation.isPending}
                                data-testid={`button-pause-${download.id}`}
                              >
                                <Pause className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>
                                <InterfaceText source={"interface.pause_44f9bf2d"} />
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={formatInterfaceMessage(
                            "interface.options_for_value_0c5a914b",
                            {
                              value: String((download.name || "download") ?? ""),
                            }
                          )}
                          data-i18n-aria-label={formatInterfaceMessage(
                            "interface.options_for_value_0c5a914b",
                            {
                              value: String((download.name || "download") ?? ""),
                            }
                          )}
                          data-testid={`button-menu-${download.id}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem
                          onClick={() => handleShowDetails(download)}
                          data-testid={`button-details-${download.id}`}
                        >
                          <Info className="h-4 w-4 me-2" />
                          <InterfaceText source={"interface.view_details_e2c15a0e"} />
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setClaimTarget(download)}
                          data-testid={`button-link-${download.id}`}
                        >
                          <Link2 className="h-4 w-4 me-2" />
                          <InterfaceText source={"interface.link_to_game_6a308240"} />
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleRemove(download, false)}
                          data-testid={`button-remove-${download.id}`}
                        >
                          <Trash2 className="h-4 w-4 me-2" />
                          <InterfaceText source={"interface.remove_download_670a40d3"} />
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleRemove(download, true)}
                          className="text-destructive"
                          data-testid={`button-remove-files-${download.id}`}
                        >
                          <Trash2 className="h-4 w-4 me-2" />
                          <InterfaceText source={"interface.remove_delete_files_152d630d"} />
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span data-testid={`text-progress-label-${download.id}`}>
                      <InterfaceText source={"interface.progress_1a36a166"} />
                    </span>
                    <span data-testid={`text-progress-value-${download.id}`}>
                      {formatRegionalPercent(
                        download.progress,
                        {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        },
                        regionalPreference
                      )}
                    </span>
                  </div>
                  <Progress
                    value={download.progress}
                    className="h-2"
                    aria-label={formatInterfaceMessage(
                      "interface.download_progress_progress_a0ea5a37",
                      {
                        progress: String(
                          formatRegionalPercent(
                            download.progress,
                            { minimumFractionDigits: 1, maximumFractionDigits: 1 },
                            regionalPreference
                          ) ?? ""
                        ),
                      }
                    )}
                    data-i18n-aria-label={formatInterfaceMessage(
                      "interface.download_progress_progress_a0ea5a37",
                      {
                        progress: String(
                          formatRegionalPercent(
                            download.progress,
                            { minimumFractionDigits: 1, maximumFractionDigits: 1 },
                            regionalPreference
                          ) ?? ""
                        ),
                      }
                    )}
                    data-testid={`progress-bar-${download.id}`}
                  />
                  {download.error && (
                    <div
                      className="text-sm text-destructive mt-2"
                      data-testid={`text-error-${download.id}`}
                    >
                      <InterfaceText source={"interface.error_32edd391"} />{" "}
                      <ServiceMessageText message={download.error} metadata={download.errorI18n} />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card data-testid="card-no-downloads">
            <CardHeader>
              <CardTitle data-testid="text-no-downloads-title">
                {downloads.length === 0 ? (
                  <InterfaceText source={"interface.no_active_downloads_168de581"} />
                ) : (
                  <InterfaceText source={"interface.no_downloads_match_the_current_fil_c678e7d7"} />
                )}
              </CardTitle>
              <CardDescription data-testid="text-no-downloads-description">
                {downloads.length === 0 ? (
                  <InterfaceText source={"interface.use_the_search_page_to_find_and_do_ca2a780b"} />
                ) : (
                  <InterfaceText source={"interface.try_adjusting_the_filters_59e26b23"} />
                )}
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>

      {/* Download Details Modal */}
      {selectedDownload &&
        (() => {
          const liveSelectedDownload =
            downloads.find(
              (d) =>
                d.downloaderId === selectedDownload.downloaderId && d.id === selectedDownload.id
            ) ?? selectedDownload;
          return (
            <DownloadDetailsModal
              downloaderId={liveSelectedDownload.downloaderId}
              downloadId={liveSelectedDownload.id}
              downloadName={liveSelectedDownload.name}
              open={detailsModalOpen}
              onOpenChange={setDetailsModalOpen}
            />
          );
        })()}

      {/* Link to Game Modal */}
      <Suspense fallback={<div className="fixed inset-0 bg-background/80 backdrop-blur-sm" />}>
        {claimTarget && (
          <ClaimDownloadModal
            download={claimTarget}
            open={!!claimTarget}
            onOpenChange={(v) => {
              if (!v) setClaimTarget(null);
            }}
          />
        )}
      </Suspense>

      {/* Batch Scan Modal */}
      <Suspense fallback={<div className="fixed inset-0 bg-background/80 backdrop-blur-sm" />}>
        <ClaimBatchModal open={batchModalOpen} onOpenChange={setBatchModalOpen} />
      </Suspense>
    </div>
  );
}
