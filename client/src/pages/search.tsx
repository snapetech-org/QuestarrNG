import {
  formatRegionalPercent,
  getRegionalLocale,
  useRegionalPreference,
} from "@/lib/regional-format";
import { useState, useEffect, useRef, useMemo, type FormEvent } from "react";
import { useQuery, useInfiniteQuery, useMutation } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/use-debounce";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatBytes, formatAge, isUsenetItem, getDownloadTypeColor } from "@/lib/downloads-utils";
import {
  formatInterfaceMessage,
  getInterfaceLanguageDirection,
  translateInterfaceLabel,
  useInterfaceLanguage,
} from "@/lib/interface-locale";
import { ApiErrorDetailText } from "@/components/ApiErrorDetailText";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import { isTorrentDownloaderType, isUsenetDownloaderType } from "@shared/downloader-types";
import { cleanReleaseName } from "@shared/title-utils";
import {
  Search,
  Download,
  Newspaper,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import type { Game } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { InterfaceText } from "@/components/InterfaceText";

interface DownloadItem {
  title: string;
  link: string;
  pubDate: string;
  description?: string;
  category?: string;
  size?: number;
  seeders?: number;
  leechers?: number;
  downloadVolumeFactor?: number;
  uploadVolumeFactor?: number;
  guid?: string;
  comments?: string;
  indexerId?: string;
  indexerName?: string;
  grabs?: number;
  age?: number;
  poster?: string;
  group?: string;
  aiLegitimacyScore?: number;
}

interface SearchResult {
  nextOffset?: number | null;
  items: DownloadItem[];
  total: number;
  offset: number;
  errors?: string[];
  errorI18n?: Array<unknown | null>;
}

interface Downloader {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
}

const createDownloadSchema = (translate: (source: string) => string) =>
  z.object({
    downloaderId: z.string().min(1, translate("Please select a downloader")),
    category: z.string().optional(),
    downloadPath: z.string().optional(),
    priority: z.number().min(1).max(10).optional(),
    password: z.string().max(200, translate("Password must be 200 characters or fewer")).optional(),
  });

type DownloadForm = z.infer<ReturnType<typeof createDownloadSchema>>;

function formatDate(dateString: string): string {
  try {
    return new Date(dateString).toLocaleDateString(getRegionalLocale());
  } catch {
    return dateString;
  }
}

const PAGE_SIZE = 50;

// Below this threshold, AI-flag the file size as suspiciously small for the release.
const AI_LEGITIMACY_WARNING_THRESHOLD = 0.5;

/**
 * Provides a search interface for finding releases across configured indexers, matching results to library games, filtering by release date, and starting downloads.
 */
export default function SearchPage() {
  const { toast } = useToast();
  const { language: interfaceLanguage } = useInterfaceLanguage();
  const downloadSchema = useMemo(() => createDownloadSchema((source) => source), []);
  const regionalPreference = useRegionalPreference();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [selectedDownload, setSelectedDownload] = useState<DownloadItem | null>(null);
  const [isDownloadDialogOpen, setIsDownloadDialogOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [fileTypes, setFileTypes] = useState("");
  const debouncedFileTypes = useDebounce(fileTypes.trim().replaceAll(" ", ""), 500);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const lastSearchQueryRef = useRef("");
  const sentinelRef = useRef<HTMLDivElement>(null);

  const {
    data,
    isLoading: isSearching,
    error: searchError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery<SearchResult, Error, InfiniteData<SearchResult>, string[], number>({
    queryKey: ["/api/search", debouncedSearchQuery, debouncedFileTypes],
    queryFn: async ({ pageParam }): Promise<SearchResult> => {
      const r = await apiRequest(
        "GET",
        `/api/search?query=${encodeURIComponent(debouncedSearchQuery)}&limit=${PAGE_SIZE}&offset=${pageParam}${debouncedFileTypes ? `&fileTypes=${encodeURIComponent(debouncedFileTypes)}` : ""}`
      );
      return r.json();
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, _allPages, lastPageParam) => {
      if (lastPage.nextOffset !== undefined) return lastPage.nextOffset ?? undefined;
      // Use "received a full page" as the continuation signal rather than comparing
      // against lastPage.total, which equals the current batch size for Torznab
      // indexers and would always terminate pagination after the first page.
      return lastPage.items.length >= PAGE_SIZE ? lastPageParam + lastPage.items.length : undefined;
    },
    enabled: debouncedSearchQuery.trim().length > 0,
  });

  const { data: libraryGames = [] } = useQuery<Game[]>({
    queryKey: ["/api/games", debouncedSearchQuery],
    queryFn: async (): Promise<Game[]> => {
      const r = await apiRequest(
        "GET",
        `/api/games?search=${encodeURIComponent(debouncedSearchQuery)}`
      );
      return r.json();
    },
    enabled: debouncedSearchQuery.trim().length > 0,
  });

  const removeGameMutation = useMutation({
    mutationFn: (gameId: string) => apiRequest("DELETE", `/api/games/${gameId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      toast({ title: "Game removed from library" });
    },
    onError: () => {
      toast({ title: "Failed to remove game", variant: "destructive" });
    },
  });

  const allItems = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);

  const filteredAndSortedItems = useMemo(() => {
    // Append T00:00:00 so the browser parses as local midnight, not UTC midnight.
    // Date-only strings ("YYYY-MM-DD") are UTC by spec; datetime strings without
    // a timezone suffix are local.
    const parseLocalDay = (s: string): number => new Date(`${s}T00:00:00`).getTime();
    const fromTime = dateFrom ? parseLocalDay(dateFrom) : null;
    const toTime = dateTo ? parseLocalDay(dateTo) + 86399999 : null;
    const mapped: { item: DownloadItem; time: number }[] = [];
    for (const item of allItems) {
      const time = new Date(item.pubDate).getTime();
      if (
        !Number.isNaN(time) &&
        (fromTime === null || time >= fromTime) &&
        (toTime === null || time <= toTime)
      ) {
        mapped.push({ item, time });
      }
    }
    return mapped.toSorted((a, b) => b.time - a.time).map(({ item }) => item);
  }, [allItems, dateFrom, dateTo]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Don't auto-fetch when an active date filter yields zero visible results —
        // that would spam the backend with rapid consecutive requests until hasNextPage
        // is exhausted (sentinel always visible in an empty list).
        const filterActive = !!(dateFrom || dateTo);
        const listIsEmpty = filteredAndSortedItems.length === 0;
        if (
          entries[0]?.isIntersecting &&
          hasNextPage &&
          !isFetchingNextPage &&
          !(filterActive && listIsEmpty)
        ) {
          void fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    filteredAndSortedItems.length,
    dateFrom,
    dateTo,
  ]);

  useEffect(() => {
    if (
      debouncedSearchQuery &&
      debouncedSearchQuery !== lastSearchQueryRef.current &&
      !isSearching
    ) {
      if (searchError) {
        toast({
          title: "Search failed",
          description: "Unable to search indexers. Please check your configuration.",
          variant: "destructive",
        });
      } else if (data) {
        const total = data.pages.at(0)?.total ?? 0;
        if (total > 0) {
          toast({
            title: "Search completed",
            description: (language) =>
              formatInterfaceMessage(
                "interface.search_results_count_b51a3250",
                { count: String(total) },
                language
              ),
          });
        } else {
          toast({
            title: "No results found",
            description: "Try a different search query",
          });
        }
        const errors = data.pages.at(0)?.errors;
        if (errors && errors.length > 0) {
          toast({
            title: "Some indexers failed",
            description: (language) =>
              formatInterfaceMessage(
                "interface.indexer_errors_count_7e2cd7f4",
                { count: String(errors.length) },
                language
              ),
            variant: "destructive",
          });
        }
      }
      lastSearchQueryRef.current = debouncedSearchQuery;
    }
  }, [data, isSearching, searchError, debouncedSearchQuery, toast]);

  const { data: downloaders = [] } = useQuery<Downloader[]>({
    queryKey: ["/api/downloaders/enabled"],
  });

  const downloadMutation = useMutation({
    mutationFn: async ({
      download,
      formData,
    }: {
      download: DownloadItem;
      formData: DownloadForm;
    }): Promise<{ success: boolean; message?: string; correlationTag?: string }> => {
      const r = await apiRequest("POST", `/api/downloaders/${formData.downloaderId}/downloads`, {
        url: download.link,
        title: download.title,
        category: formData.category || undefined,
        downloadPath: formData.downloadPath,
        priority: formData.priority,
        downloadType: isUsenetItem(download) ? "usenet" : "torrent",
        password: formData.password || undefined,
      });
      return r.json();
    },
    onSuccess: (result) => {
      if (result.success) {
        const awaitingConfirmation = Boolean(result.correlationTag);
        toast({
          title: awaitingConfirmation ? "Checking qBittorrent" : "Download started successfully",
          ...(awaitingConfirmation
            ? {
                description: result.message ? (
                  <ServiceMessageText message={result.message} metadata={result} />
                ) : (
                  "The request was accepted, but qBittorrent has not confirmed the download yet. Check qBittorrent before retrying to avoid a duplicate."
                ),
              }
            : {}),
        });
        setIsDownloadDialogOpen(false);
        setSelectedDownload(null);
        void queryClient.invalidateQueries({ queryKey: ["/api/downloads"] });
        void queryClient.invalidateQueries({ queryKey: ["/api/downloads/summary"] });
      } else {
        toast({
          title: result.message ? (
            <ServiceMessageText message={result.message} metadata={result} />
          ) : (
            "Failed to start download"
          ),
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to start download", variant: "destructive" });
    },
  });

  const form = useForm<DownloadForm>({
    resolver: zodResolver(downloadSchema),
    defaultValues: {
      downloaderId: "",
      category: "",
      downloadPath: "",
      priority: 5,
      password: "",
    },
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
  };

  const handleDownload = (download: DownloadItem) => {
    const isUsenet = isUsenetItem(download);
    const compatibleDownloaders = downloaders.filter((d) =>
      isUsenet ? isUsenetDownloaderType(d.type) : isTorrentDownloaderType(d.type)
    );

    if (compatibleDownloaders.length === 0) {
      toast({
        title: "No compatible downloaders",
        description: (language) =>
          formatInterfaceMessage(
            "interface.please_configure_a_type_downloader_18aae4bb",
            { type: translateInterfaceLabel(isUsenet ? "Usenet" : "Torrent", language) },
            language
          ),
        variant: "destructive",
      });
      return;
    }

    setSelectedDownload(download);
    form.reset({
      downloaderId: compatibleDownloaders[0]?.id || "",
      category: "",
      downloadPath: "",
      priority: 5,
      password: "",
    });
    setIsDownloadDialogOpen(true);
  };

  const onSubmitDownload = (formValues: DownloadForm) => {
    if (selectedDownload) {
      downloadMutation.mutate({ download: selectedDownload, formData: formValues });
    }
  };

  const filteredDownloaders = selectedDownload
    ? downloaders.filter((d) =>
        isUsenetItem(selectedDownload)
          ? isUsenetDownloaderType(d.type)
          : isTorrentDownloaderType(d.type)
      )
    : downloaders;

  const firstPage = data?.pages.at(0);
  const totalResults = firstPage?.total ?? 0;
  const indexerErrors = firstPage?.errors;

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          <InterfaceText source={"navigation.search"} />
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          <InterfaceText source={"interface.search_for_games_across_configured_47f97c02"} />
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className={`flex gap-2 ${showFilters ? "mb-3" : "mb-6"}`}
        data-testid="form-search"
      >
        <div className="flex-1">
          <Input
            placeholder="Enter game title..."
            data-i18n-placeholder={"interface.enter_game_title_cba9342b"}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-query"
          />
        </div>
        <Button type="submit" disabled={isSearching} data-testid="button-search">
          {isSearching ? (
            <>
              <Search className="h-4 w-4 me-2 animate-spin" />
              <InterfaceText source={"interface.searching_a889b573"} />
            </>
          ) : (
            <>
              <Search className="h-4 w-4 me-2" />
              <InterfaceText source={"navigation.search"} />
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowFilters((v) => !v)}
          aria-label="Toggle filters"
          data-i18n-aria-label={"interface.toggle_filters_f4e496fe"}
          aria-expanded={showFilters}
          data-testid="button-toggle-filters"
        >
          {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </form>

      {showFilters && (
        <div className="mb-3 space-y-1">
          <label htmlFor="verified-file-types" className="text-sm font-medium">
            <InterfaceText source="interface.verified_file_types_d9050498" />
          </label>
          <Input
            id="verified-file-types"
            value={fileTypes}
            onChange={(event) => setFileTypes(event.target.value)}
            placeholder="Any type, or e.g. nsp,xci"
            data-i18n-placeholder="interface.any_type_or_e_g_nsp_xci_c59f3b99"
            maxLength={120}
          />
          <p className="text-xs text-muted-foreground">
            <InterfaceText source="interface.only_releases_whose_torrent_file_l_20745ac3" />
          </p>
        </div>
      )}
      {/* Collapsible date filter row */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-3 mb-6 p-3 rounded-md border bg-muted/30">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            <InterfaceText source={"interface.release_date_fe8488ec"} />
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="date-from" className="text-sm text-muted-foreground">
              <InterfaceText source={"interface.from_18743595"} />
            </label>
            <Input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-40 h-8 text-sm"
              data-testid="input-date-from"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="date-to" className="text-sm text-muted-foreground">
              <InterfaceText source={"interface.to_41f59644"} />
            </label>
            <Input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-40 h-8 text-sm"
              data-testid="input-date-to"
            />
          </div>
          {!!(dateFrom || dateTo) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
              data-testid="button-clear-dates"
            >
              <InterfaceText source={"interface.clear_04a57fc2"} />
            </Button>
          )}
        </div>
      )}

      {/* Search error */}
      {!!searchError && (
        <Card className="mb-6" data-testid="card-search-error">
          <CardHeader>
            <CardTitle className="text-destructive" data-testid="text-search-error-title">
              <InterfaceText source={"interface.search_error_070efeb3"} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p data-testid="text-search-error-message">
              <InterfaceText source={"interface.failed_to_search_indexers_please_c_6f3faf70"} />
            </p>
          </CardContent>
        </Card>
      )}

      {!!data && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-base font-semibold" data-testid="text-search-results-count">
              {formatInterfaceMessage("interface.search_results_count_b51a3250", {
                count: totalResults,
              })}
              {!!(dateFrom || dateTo) && filteredAndSortedItems.length !== allItems.length && (
                <span className="text-muted-foreground font-normal text-sm ms-2">
                  ({filteredAndSortedItems.length}{" "}
                  <InterfaceText source={"interface.shown_with_filter_ef00e2d7"} />
                </span>
              )}
            </h2>
            {!!indexerErrors && indexerErrors.length > 0 && (
              <Badge variant="destructive" data-testid="badge-indexer-errors">
                {indexerErrors.length}{" "}
                <InterfaceText source={"interface.indexer_error_s_d4280d7e"} />
              </Badge>
            )}
          </div>

          {!!indexerErrors && indexerErrors.length > 0 && (
            <Card className="mb-4" data-testid="card-indexer-errors">
              <CardHeader>
                <CardTitle
                  className="text-sm text-destructive"
                  data-testid="text-indexer-errors-title"
                >
                  <InterfaceText source={"interface.indexer_errors_2a202d97"} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-sm space-y-1" data-testid="list-indexer-errors">
                  {indexerErrors.map((error, index) => (
                    <li
                      key={index}
                      className="text-muted-foreground"
                      data-testid={`error-message-${index}`}
                    >
                      •{" "}
                      <ApiErrorDetailText
                        source={error}
                        metadata={firstPage?.errorI18n?.[index] ?? null}
                        legacyApiFallback={false}
                      />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Library match banner */}
          {libraryGames.length > 0 && (
            <div
              className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-4 py-2.5"
              data-testid="banner-library-matches"
            >
              <span className="text-xs font-medium text-muted-foreground">
                <InterfaceText source={"interface.in_your_library_bdf34248"} />
              </span>
              {libraryGames.map((game) => (
                <div
                  key={game.id}
                  className="flex items-center gap-1 rounded bg-muted px-2 py-0.5"
                  data-testid={`library-game-${game.id}`}
                >
                  <span className="text-sm">{game.title}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 text-destructive/70 hover:text-destructive"
                    onClick={() => removeGameMutation.mutate(game.id)}
                    disabled={removeGameMutation.isPending}
                    aria-label={formatInterfaceMessage(
                      "interface.remove_title_from_library_1a8c679c",
                      {
                        title: String(game.title ?? ""),
                      }
                    )}
                    data-i18n-aria-label={formatInterfaceMessage(
                      "interface.remove_title_from_library_1a8c679c",
                      {
                        title: String(game.title ?? ""),
                      }
                    )}
                    data-testid={`button-remove-game-${game.id}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="border rounded-md divide-y overflow-hidden">
            <div className="bg-muted/50 p-2 text-xs font-medium flex justify-between items-center px-4">
              <div>
                <InterfaceText source={"interface.release_name_68ad8e41"} />
              </div>
              <div className="w-[40px] text-end">
                <InterfaceText source={"interface.action_0a77a91f"} />
              </div>
            </div>
            {filteredAndSortedItems.length > 0 ? (
              <>
                {filteredAndSortedItems.map((download, index) => {
                  const isUsenet = isUsenetItem(download);
                  const itemKey = download.guid ?? download.link;
                  return (
                    <div
                      key={itemKey}
                      className="p-3 text-sm flex justify-between items-center hover:bg-muted/30 transition-colors gap-4 px-4"
                      data-testid={`card-torrent-${index}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div
                            className="font-medium truncate flex-1"
                            title={download.title}
                            data-i18n-title={download.title}
                          >
                            {download.title}
                          </div>
                          <div className="text-[10px] text-muted-foreground/70 bg-muted px-1.5 py-0.5 rounded uppercase font-bold">
                            {cleanReleaseName(download.title)}
                          </div>
                          <Badge
                            className={`text-xs flex-shrink-0 border-none ${getDownloadTypeColor(isUsenet ? "usenet" : "torrent")}`}
                          >
                            {isUsenet ? (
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
                          {download.aiLegitimacyScore !== undefined &&
                            download.aiLegitimacyScore < AI_LEGITIMACY_WARNING_THRESHOLD && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge
                                    variant="destructive"
                                    className="text-xs flex-shrink-0 gap-1"
                                    data-testid={`badge-ai-legitimacy-warning-${index}`}
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                    <InterfaceText source={"interface.check_size_071e13dc"} />
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <InterfaceText
                                    source="interface.ai_flagged_this_file_size_as_unusu_d3f30955"
                                    values={{
                                      percent: formatRegionalPercent(
                                        download.aiLegitimacyScore * 100,
                                        { maximumFractionDigits: 0 },
                                        regionalPreference
                                      ),
                                    }}
                                  />
                                </TooltipContent>
                              </Tooltip>
                            )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatDate(download.pubDate)}</span>
                          <span>•</span>
                          <span>{download.size ? formatBytes(download.size) : "-"}</span>
                          <span>•</span>
                          {isUsenet ? (
                            <>
                              {download.grabs !== undefined && (
                                <>
                                  <span className="text-primary font-medium">{download.grabs}</span>
                                  <span>
                                    <InterfaceText source={"interface.grabs_b24adba4"} />
                                  </span>
                                  {download.age !== undefined && <span>•</span>}
                                </>
                              )}
                              {download.age !== undefined && (
                                <span
                                  className="text-muted-foreground font-medium"
                                  lang={interfaceLanguage}
                                  dir={getInterfaceLanguageDirection(interfaceLanguage)}
                                >
                                  {formatAge(download.age, interfaceLanguage, regionalPreference)}
                                </span>
                              )}
                            </>
                          ) : (
                            <div className="flex items-center gap-1">
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                {download.seeders ?? 0}
                              </span>
                              <span>/</span>
                              <span className="text-destructive font-medium">
                                {download.leechers ?? 0}
                              </span>
                              <span>
                                <InterfaceText source={"interface.peers_0326f84e"} />
                              </span>
                            </div>
                          )}
                          {!!download.description && (
                            <>
                              <span>•</span>
                              <span
                                className="truncate max-w-[300px]"
                                title={download.description}
                                data-i18n-title={download.description}
                              >
                                {download.description}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="w-[40px] text-end flex-shrink-0">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div
                              className="inline-block"
                              tabIndex={downloaders.length === 0 ? 0 : -1}
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDownload(download)}
                                disabled={downloaders.length === 0}
                                className="h-8 w-8"
                                data-testid={`button-download-${index}`}
                                aria-label={formatInterfaceMessage(
                                  "interface.start_download_for_title_8ab69bd2",
                                  {
                                    title: String(download.title ?? ""),
                                  }
                                )}
                                data-i18n-aria-label={formatInterfaceMessage(
                                  "interface.start_download_for_title_8ab69bd2",
                                  {
                                    title: String(download.title ?? ""),
                                  }
                                )}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              {downloaders.length === 0 ? (
                                <InterfaceText source="interface.configure_a_downloader_first_14107b71" />
                              ) : (
                                <InterfaceText source="interface.start_download_3d514841" />
                              )}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })}
              </>
            ) : (
              <div className="p-8 text-center text-muted-foreground" data-testid="card-no-results">
                <p className="font-medium text-foreground">
                  <InterfaceText source={"interface.no_results_found_c67faff8"} />
                </p>
                <p className="text-sm mt-1">
                  {dateFrom || dateTo ? (
                    <InterfaceText source="interface.no_releases_match_the_selected_dat_f178dd25" />
                  ) : (
                    <InterfaceText source="interface.try_adjusting_your_search_terms_or_3be77ff9" />
                  )}
                </p>
                {!!(dateFrom || dateTo) && hasNextPage && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => void fetchNextPage()}
                    disabled={isFetchingNextPage}
                    data-testid="button-load-more-results"
                  >
                    {isFetchingNextPage ? (
                      <InterfaceText source="interface.loading_more_results_42aaa318" />
                    ) : (
                      <InterfaceText source="interface.load_more_results_2600c090" />
                    )}
                  </Button>
                )}
              </div>
            )}
            {/* Infinite scroll sentinel — always rendered so observer reattaches after filter changes */}
            <div ref={sentinelRef} className="flex justify-center py-3">
              {isFetchingNextPage && (
                <Search className="h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
          </div>
        </div>
      )}

      {!searchQuery && !data && (
        <Card data-testid="card-start-searching">
          <CardHeader>
            <CardTitle data-testid="text-start-searching-title">
              <InterfaceText source={"interface.start_searching_a1718a9f"} />
            </CardTitle>
            <CardDescription data-testid="text-start-searching-description">
              <InterfaceText source={"interface.enter_a_game_title_above_to_search_708dc202"} />
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Download Dialog */}
      <Dialog open={isDownloadDialogOpen} onOpenChange={setIsDownloadDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              <InterfaceText source={"interface.start_download_6361b161"} />
            </DialogTitle>
            <DialogDescription>
              <InterfaceText source={"interface.configure_download_settings_for_f79bfa8d"} />{" "}
              {selectedDownload?.title}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitDownload)} className="space-y-4">
              <FormField
                control={form.control}
                name="downloaderId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <InterfaceText source={"interface.downloader_2ca21a32"} />
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-downloader">
                          <SelectValue
                            placeholder="Select downloader"
                            data-i18n-placeholder={"interface.select_downloader_c88f5680"}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {filteredDownloaders.map((downloader) => (
                          <SelectItem
                            key={downloader.id}
                            value={downloader.id}
                            data-testid={`option-downloader-${downloader.id}`}
                          >
                            {downloader.name} ({downloader.type})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <InterfaceText source={"interface.category_optional_62084aac"} />
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="games"
                        {...field}
                        data-testid="input-download-category"
                        data-i18n-placeholder={"interface.games_ce3e2b9c"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="downloadPath"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <InterfaceText source={"interface.download_path_optional_b80c57e3"} />
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Use default path"
                        data-i18n-placeholder={"interface.use_default_path_14eafa44"}
                        {...field}
                        data-testid="input-download-path"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <InterfaceText source={"interface.priority_1_10_40c5ba75"} />
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="10"
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value) || 5)}
                        data-testid="input-download-priority"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {selectedDownload && isUsenetItem(selectedDownload) && (
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        <InterfaceText source={"interface.archive_password_optional_24812f75"} />
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="e.g. 404"
                          {...field}
                          data-testid="input-download-password"
                          data-i18n-placeholder={"interface.e_g_404_c875c07b"}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        <InterfaceText
                          source={"interface.some_usenet_releases_ship_as_passw_7bcebd2a"}
                        />
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDownloadDialogOpen(false)}
                  data-testid="button-cancel-download"
                >
                  <InterfaceText source={"interface.cancel_35afca3b"} />
                </Button>
                <Button
                  type="submit"
                  disabled={downloadMutation.isPending}
                  data-testid="button-start-download"
                >
                  {downloadMutation.isPending ? (
                    <InterfaceText source="interface.starting_6cac833d" />
                  ) : (
                    <InterfaceText source="interface.start_download_6361b161" />
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
