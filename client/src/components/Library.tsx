import GameNight from "./GameNight";
import {
  getInterfaceCollator,
  useInterfaceLanguage,
  formatInterfaceMessage,
  translateInterfaceLabel,
} from "@/lib/interface-locale";
import { formatRegionalNumber, useRegionalPreference } from "@/lib/regional-format";
import React, { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import PageToolbar from "./PageToolbar";
import GameGrid from "./GameGrid";
import AddGameModal from "./AddGameModal";
import {
  Archive,
  Bookmark,
  CheckCircle2,
  EyeOff,
  Filter,
  Gamepad2,
  LayoutGrid,
  Library as LibraryIcon,
  Plus,
  Settings2,
  X,
} from "lucide-react";
import { type Game, type UserSettings } from "@shared/schema";
import { isPlatformNameSelected, selectedPlatformNames } from "@shared/platforms";
import { getStatusSourceLabel, type GameStatus } from "./StatusBadge";
import LinuxFilterSelect from "./LinuxFilterSelect";
import {
  LINUX_FILTER_LABELS,
  matchesLinuxFilter,
  type LinuxFilterMode,
} from "@shared/linux-support";
import { useHiddenMutation } from "@/hooks/use-hidden-mutation";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/use-debounce";
import { calculateLibraryStats } from "@/lib/stats";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useViewControls } from "@/hooks/use-view-controls";
import { useLocalStorageState } from "@/hooks/use-local-storage-state";
import { setAddGamePendingQuery, clearAddGamePendingQuery } from "@/lib/add-game-store";
import { useDownloadSummary } from "@/hooks/use-download-summary";
import GameFilterPills from "./GameFilterPills";
import PendingImportsCard from "./PendingImportsCard";
import WantedContentCard from "./WantedContentCard";
import BacklogRoulette from "./BacklogRoulette";
import { LIBRARY_SORT_OPTIONS, sortLibraryGames, type LibrarySortOption } from "@/lib/game-sort";
import { InterfaceText } from "@/components/InterfaceText";
import { TAGS_KEY, type Tag } from "@/lib/tags";

function LabeledSwitch({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="cursor-pointer">
        {label}
      </Label>
    </div>
  );
}

/** Display the user's collection with search, filters and status actions. */
export default function Library() {
  const regionalPreference = useRegionalPreference();
  const { language: interfaceLanguage } = useInterfaceLanguage();
  const nameCollator = useMemo(() => getInterfaceCollator(interfaceLanguage), [interfaceLanguage]);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<GameStatus | "all">("all");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [linuxFilter, setLinuxFilter] = useLocalStorageState<LinuxFilterMode>(
    "libraryLinuxFilter",
    "all"
  );
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [showSearchResultsOnly, setShowSearchResultsOnly] = useState(false);
  const [showDownloadsOnly, setShowDownloadsOnly] = useState(false);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [showUnratedOnly, setShowUnratedOnly] = useState(false);
  // Session-only overrides for the account-level default filters (see Settings
  // > Library Filtering). These don't persist so the defaults apply again next visit.
  const [showShelvedOverride, setShowShelvedOverride] = useState(false);
  const [showOwnedInResultsOverride, setShowOwnedInResultsOverride] = useState(false);
  const [sortBy, setSortBy] = useLocalStorageState<LibrarySortOption>(
    "librarySortBy",
    "added-desc"
  );

  const clearAllFilters = useCallback(() => {
    setStatusFilter("all");
    setGenreFilter("all");
    setPlatformFilter("all");
    setLinuxFilter("all");
    setTagFilter("all");
    setShowSearchResultsOnly(false);
    setShowDownloadsOnly(false);
    setMinRating(null);
    setShowUnratedOnly(false);
    setShowShelvedOverride(false);
    setShowOwnedInResultsOverride(false);
  }, [setLinuxFilter]);

  const { viewMode, setViewMode, listDensity, setListDensity } = useViewControls("dashboard");
  const [gridColumns, setGridColumns] = useLocalStorageState("dashboardGridColumns", 5);
  const [showHiddenGames, setShowHiddenGames] = useLocalStorageState("showHiddenGames", false);
  const downloadSummaries = useDownloadSummary();

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: userSettings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });
  const { data: tags = [] } = useQuery<Tag[]>({ queryKey: TAGS_KEY });
  const { data: taggedGames } = useQuery<Game[]>({
    queryKey: [`/api/tags/${tagFilter}/games`],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/tags/${tagFilter}/games`);
      return response.json();
    },
    enabled: tagFilter !== "all",
  });
  const taggedGameIds = useMemo(
    () => new Set(taggedGames?.map((game) => game.id) ?? []),
    [taggedGames]
  );
  const hideShelvedByDefault = (userSettings?.hideShelvedByDefault ?? true) && !showShelvedOverride;
  const hideOwnedInHasResults =
    (userSettings?.hideOwnedInHasResults ?? true) && !showOwnedInResultsOverride;

  const {
    data: games = [],
    isLoading,
    isFetching,
  } = useQuery<Game[]>({
    queryKey: ["/api/games", debouncedSearchQuery, showHiddenGames],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearchQuery.trim()) params.set("search", debouncedSearchQuery.trim());
      if (showHiddenGames) params.set("includeHidden", "true");
      const response = await apiRequest("GET", `/api/games?${params}`);
      return response.json();
    },
    placeholderData: keepPreviousData,
  });

  const statusMutation = useMutation({
    mutationFn: async ({ gameId, status }: { gameId: string; status: GameStatus }) => {
      const response = await apiRequest("PATCH", `/api/games/${gameId}/status`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      toast({ description: "Game status updated successfully" });
    },
    onError: () => {
      toast({
        description: "Failed to update game status",
        variant: "destructive",
      });
    },
  });

  const hiddenMutation = useHiddenMutation({
    hiddenSuccessMessage: "Game hidden from library",
    unhiddenSuccessMessage: "Game unhidden",
    errorMessage: "Failed to update game visibility",
  });

  // The platforms the user selected in Settings → Appearance → Platforms. Only these appear
  // in the filter dropdown; games on other platforms stay in the library.
  const { data: igdbPlatforms = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: ["/api/igdb/platforms"],
  });

  // ⚡ Bolt: Consolidate multiple array traversals into a single pass to
  // optimize render performance and reduce unnecessary allocations.
  const { uniqueGenres, uniquePlatforms } = useMemo(() => {
    const genreSet = new Set<string>();
    const platformSet = new Set<string>();

    for (const g of games) {
      if (g.genres) {
        for (const genre of g.genres) {
          genreSet.add(genre);
        }
      }
      if (g.platforms) {
        for (const platform of g.platforms) {
          platformSet.add(platform);
        }
      }
    }

    return {
      uniqueGenres: Array.from(genreSet).sort(nameCollator.compare),
      uniquePlatforms: Array.from(platformSet).sort(nameCollator.compare),
    };
  }, [games, nameCollator]);

  const visiblePlatforms = useMemo(() => {
    // The platform setting stores IGDB ids, while `games.platforms` holds IGDB
    // names, so translate once via the platform list both surfaces share.
    const allowed = selectedPlatformNames(igdbPlatforms, userSettings?.importPlatformIds);
    const filtered = uniquePlatforms.filter((platform) =>
      isPlatformNameSelected(platform, allowed, userSettings?.importPlatformIds)
    );
    // An empty `allowed` means one of two things: while the IGDB platform list
    // is still loading (or errored) every name is filtered out and the dropdown
    // would blank, so fall back to the unfiltered list. Once the list is present
    // an empty `filtered` is a genuine zero-overlap selection — return it, or
    // the dropdown would offer platforms the user did not select.
    return igdbPlatforms.length === 0 ? uniquePlatforms : filtered;
  }, [uniquePlatforms, igdbPlatforms, userSettings?.importPlatformIds]);

  // The Platforms setting can drop the platform currently being filtered on.
  // Reset to "all" so a stale value cannot filter the grid invisibly (it would
  // leave an active-filter pill with no matching dropdown option).
  useEffect(() => {
    if (platformFilter === "all") return;
    if (visiblePlatforms.includes(platformFilter)) return;
    setPlatformFilter("all");
  }, [visiblePlatforms, platformFilter]);

  const filteredGames = useMemo(() => {
    const filtered = games.filter((game) => {
      if (statusFilter !== "all" && game.status !== statusFilter) return false;
      // Shelved games are hidden by default unless the user explicitly filters
      // by the Shelved status, which always takes precedence over the default.
      if (hideShelvedByDefault && statusFilter === "all" && game.status === "shelved") return false;
      if (genreFilter !== "all" && !game.genres?.includes(genreFilter)) return false;
      if (platformFilter !== "all" && !game.platforms?.includes(platformFilter)) return false;
      if (!matchesLinuxFilter(game, linuxFilter)) return false;
      if (tagFilter !== "all" && !taggedGameIds.has(game.id)) return false;
      if (showSearchResultsOnly && !game.searchResultsAvailable) return false;
      // Owned games are skipped by the Has Results filter by default (you
      // already own them), unless the user explicitly filters by Owned status.
      if (
        showSearchResultsOnly &&
        hideOwnedInHasResults &&
        statusFilter !== "owned" &&
        game.status === "owned"
      )
        return false;
      if (showDownloadsOnly && !downloadSummaries[game.id]) return false;
      if (showUnratedOnly) return game.userRating === null;
      if (minRating !== null && (game.userRating === null || game.userRating < minRating))
        return false;
      return true;
    });
    return sortLibraryGames(filtered, sortBy, interfaceLanguage);
  }, [
    games,
    statusFilter,
    genreFilter,
    platformFilter,
    linuxFilter,
    tagFilter,
    taggedGameIds,
    showSearchResultsOnly,
    hideShelvedByDefault,
    hideOwnedInHasResults,
    showDownloadsOnly,
    downloadSummaries,
    minRating,
    showUnratedOnly,
    sortBy,
    interfaceLanguage,
  ]);

  const activeFilters = useMemo(() => {
    const filters: {
      source: string;
      values?: Record<string, string | number>;
      onRemove: () => void;
    }[] = [];
    if (statusFilter !== "all")
      filters.push({
        source: "Status: {status}",
        values: {
          status: translateInterfaceLabel(getStatusSourceLabel(statusFilter), interfaceLanguage),
        },
        onRemove: () => setStatusFilter("all"),
      });
    if (genreFilter !== "all")
      filters.push({
        source: "Genre: {genre}",
        values: { genre: genreFilter },
        onRemove: () => setGenreFilter("all"),
      });
    if (platformFilter !== "all")
      filters.push({
        source: "Platform: {platform}",
        values: { platform: platformFilter },
        onRemove: () => setPlatformFilter("all"),
      });
    if (linuxFilter !== "all")
      filters.push({
        source: "Linux: {filter}",
        values: {
          filter: translateInterfaceLabel(LINUX_FILTER_LABELS[linuxFilter], interfaceLanguage),
        },
        onRemove: () => setLinuxFilter("all"),
      });
    if (tagFilter !== "all") {
      const tag = tags.find((item) => item.id === tagFilter);
      filters.push({
        source: "Tag: {tag}",
        values: { tag: tag?.name ?? "" },
        onRemove: () => setTagFilter("all"),
      });
    }
    if (showSearchResultsOnly)
      filters.push({
        source: "Has Search Results",
        onRemove: () => setShowSearchResultsOnly(false),
      });
    if (showDownloadsOnly)
      filters.push({ source: "Has Downloads", onRemove: () => setShowDownloadsOnly(false) });
    if (minRating !== null)
      filters.push({
        source: "Rating: ≥ {rating}",
        values: {
          rating: formatRegionalNumber(minRating, { maximumFractionDigits: 1 }, regionalPreference),
        },
        onRemove: () => setMinRating(null),
      });
    if (showUnratedOnly)
      filters.push({ source: "Unrated only", onRemove: () => setShowUnratedOnly(false) });
    if (showShelvedOverride)
      filters.push({
        source: "Shelved games shown",
        onRemove: () => setShowShelvedOverride(false),
      });
    if (showSearchResultsOnly && showOwnedInResultsOverride)
      filters.push({
        source: "Owned games shown in results",
        onRemove: () => setShowOwnedInResultsOverride(false),
      });
    return filters;
  }, [
    statusFilter,
    genreFilter,
    platformFilter,
    linuxFilter,
    tagFilter,
    tags,
    showSearchResultsOnly,
    showDownloadsOnly,
    minRating,
    showUnratedOnly,
    regionalPreference,
    interfaceLanguage,
    setLinuxFilter,
    showShelvedOverride,
    showOwnedInResultsOverride,
  ]);

  const libStats = useMemo(
    () => calculateLibraryStats(games, regionalPreference, interfaceLanguage),
    [games, regionalPreference, interfaceLanguage]
  );

  // Keep the last known non-empty stats so the header line doesn't vanish
  // when a search returns zero results.
  const stableLibStatsRef = useRef(libStats);
  if (libStats.totalGames > 0) stableLibStatsRef.current = libStats;
  const stableLibStats = stableLibStatsRef.current;

  const filtersActive = filteredGames.length < games.length;

  // Sync dashboard search query to the add-game store so the Header's AddGameModal
  // can pre-fill when opened while the user has typed something here.
  useEffect(() => {
    setAddGamePendingQuery(searchQuery);
  }, [searchQuery]);

  // Clear the add-game store only on unmount.
  useEffect(() => {
    return () => {
      clearAddGamePendingQuery();
    };
  }, []);

  const handleStatusChange = useCallback(
    (gameId: string, newStatus: GameStatus) => {
      statusMutation.mutate({ gameId, status: newStatus });
    },
    [statusMutation]
  );

  const handleToggleHidden = useCallback(
    (gameId: string, hidden: boolean) => {
      hiddenMutation.mutate({ gameId, hidden });
    },
    [hiddenMutation]
  );

  const handleSortChange = useCallback(
    (value: string) => setSortBy(value as LibrarySortOption),
    [setSortBy]
  );

  /** Persist the roulette choice using the Library's existing status feedback. */
  async function markRouletteGameAsPlaying(gameId: string) {
    await statusMutation.mutateAsync({ gameId, status: "playing" });
  }

  return (
    <div className="h-full overflow-auto px-3 py-4 sm:p-6" data-testid="layout-dashboard">
      <div className="space-y-3">
        {/* Page header */}
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            <InterfaceText source={"interface.my_library_b1cd94f4"} />
          </h1>
          {stableLibStats.totalGames > 0 && (
            <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-sm text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">
                  {filtersActive ? filteredGames.length : stableLibStats.totalGames}
                </span>{" "}
                {filtersActive ? (
                  <InterfaceText
                    source={"interface.showngames_of_totalgames_games_sho_a3741d93"}
                    values={{
                      shownGames: String(filteredGames.length),
                      totalGames: String(stableLibStats.totalGames ?? ""),
                    }}
                  />
                ) : (
                  <InterfaceText source={"interface.games_ce3e2b9c"} />
                )}
              </span>
              <span className="opacity-30">·</span>
              <span className="flex items-center gap-1">
                <Bookmark className="h-3 w-3" />
                <span className="font-medium text-foreground">
                  {stableLibStats.statusBreakdown.wanted}
                </span>{" "}
                <InterfaceText source={"interface.wanted_cfe3bdee"} />
              </span>
              <span className="opacity-30">·</span>
              <span className="flex items-center gap-1">
                <LibraryIcon className="h-3 w-3" />
                <span className="font-medium text-foreground">
                  {stableLibStats.statusBreakdown.owned}
                </span>{" "}
                <InterfaceText source={"interface.owned_e367307e"} />
              </span>
              <span className="opacity-30">·</span>
              <span className="flex items-center gap-1">
                <Gamepad2 className="h-3 w-3" />
                <span className="font-medium text-foreground">
                  {stableLibStats.statusBreakdown.playing}
                </span>{" "}
                <InterfaceText source={"interface.playing_71ef5835"} />
              </span>
              <span className="opacity-30">·</span>
              <span className="flex items-center gap-1">
                <Archive className="h-3 w-3" />
                <span className="font-medium text-foreground">
                  {stableLibStats.statusBreakdown.shelved}
                </span>{" "}
                <InterfaceText source={"interface.shelved_5951cb52"} />
              </span>
              <span className="opacity-30">·</span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                <span className="font-medium text-foreground">
                  {stableLibStats.statusBreakdown.completed}
                </span>{" "}
                <InterfaceText source={"interface.completed_f4748112"} />
              </span>
              {stableLibStats.avgRating !== "N/A" && (
                <>
                  <span className="opacity-30">·</span>
                  <span>
                    <InterfaceText source={"interface.avg_1f98b89f"} />{" "}
                    <span className="font-medium text-foreground">
                      <span aria-hidden="true">⭐</span> {stableLibStats.avgRating}
                    </span>
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <PendingImportsCard />
        <WantedContentCard />
        <GameNight games={filteredGames} start={markRouletteGameAsPlaying} />

        {/* Toolbar: search + filter pills + view controls + filter toggle + grid settings */}
        <PageToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search your library…"
          filterPills={
            <div className="hidden sm:contents">
              <GameFilterPills
                showSearchResultsOnly={showSearchResultsOnly}
                setShowSearchResultsOnly={setShowSearchResultsOnly}
                showDownloadsOnly={showDownloadsOnly}
                setShowDownloadsOnly={setShowDownloadsOnly}
              />
            </div>
          }
          sortValue={sortBy}
          onSortChange={handleSortChange}
          sortOptions={LIBRARY_SORT_OPTIONS}
          sortAriaLabel="Sort library games"
          viewControls={{
            viewMode,
            onViewModeChange: setViewMode,
            listDensity,
            onListDensityChange: setListDensity,
          }}
          actions={
            <>
              <BacklogRoulette
                games={filteredGames}
                loading={isFetching || searchQuery !== debouncedSearchQuery}
                onStartPlaying={markRouletteGameAsPlaying}
              />
              <div className="flex sm:hidden items-center gap-2">
                <GameFilterPills
                  showSearchResultsOnly={showSearchResultsOnly}
                  setShowSearchResultsOnly={setShowSearchResultsOnly}
                  showDownloadsOnly={showDownloadsOnly}
                  setShowDownloadsOnly={setShowDownloadsOnly}
                />
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={showFilters ? "secondary" : "outline"}
                    size="sm"
                    className="h-8 gap-1.5"
                    onClick={() => setShowFilters((v) => !v)}
                    aria-label="Toggle filters"
                    data-i18n-aria-label={"interface.toggle_filters_f4e496fe"}
                    aria-expanded={showFilters}
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      <InterfaceText source={"interface.filters_0b3aa6ec"} />
                    </span>
                    {activeFilters.length > 0 && (
                      <span className="ms-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold w-4 h-4 flex items-center justify-center">
                        {activeFilters.length}
                      </span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="sm:hidden">
                  <InterfaceText source={"interface.filters_0b3aa6ec"} />
                </TooltipContent>
              </Tooltip>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    aria-label="Grid settings"
                    data-i18n-aria-label={"interface.grid_settings_aca8028e"}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 space-y-4 p-4">
                  <div
                    className={`space-y-3 ${viewMode === "list" ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <Label
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-disabled={viewMode === "list"}
                      >
                        <LayoutGrid className="h-4 w-4" />
                        <InterfaceText source={"interface.grid_columns_cbdbac6e"} />
                      </Label>
                      <span className="text-sm font-bold w-4 text-center">{gridColumns}</span>
                    </div>
                    <Slider
                      value={[gridColumns]}
                      onValueChange={([val]) => val !== undefined && setGridColumns(val)}
                      min={2}
                      max={10}
                      step={1}
                      disabled={viewMode === "list"}
                      aria-label="Grid columns"
                      data-i18n-aria-label={"interface.grid_columns_18fbc6ce"}
                    />
                    <p className="text-xs text-muted-foreground">
                      {viewMode === "list" ? (
                        <InterfaceText
                          source={"interface.switch_to_grid_view_to_adjust_the_d1a4985d"}
                        />
                      ) : (
                        <InterfaceText
                          source={"interface.number_of_columns_in_the_game_grid_f3a0e2ed"}
                        />
                      )}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t pt-3">
                    <Label
                      htmlFor="show-hidden"
                      className="flex items-center gap-2 text-sm font-medium cursor-pointer"
                    >
                      <EyeOff className="h-4 w-4" />
                      <InterfaceText source={"interface.show_hidden_games_57e5aa6b"} />
                    </Label>
                    <Switch
                      id="show-hidden"
                      checked={showHiddenGames}
                      onCheckedChange={setShowHiddenGames}
                    />
                  </div>
                </PopoverContent>
              </Popover>
            </>
          }
        />

        {/* Active filter badges */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeFilters.map((f) => (
              <Badge key={f.source} variant="secondary" className="gap-1">
                <InterfaceText source={f.source} values={f.values} />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-3 w-3 p-0 hover:bg-transparent"
                  onClick={f.onRemove}
                  aria-label={formatInterfaceMessage(
                    "interface.remove_filter_label_27013441",
                    {
                      label: formatInterfaceMessage(f.source, f.values ?? {}, interfaceLanguage),
                    },
                    interfaceLanguage
                  )}
                  data-i18n-aria-label={formatInterfaceMessage(
                    "interface.remove_filter_label_27013441",
                    {
                      label: formatInterfaceMessage(f.source, f.values ?? {}, interfaceLanguage),
                    },
                    interfaceLanguage
                  )}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground px-2"
              onClick={clearAllFilters}
            >
              <X className="h-3 w-3" />
              <InterfaceText source={"interface.clear_all_797a9445"} />
            </Button>
            <span className="text-xs text-muted-foreground">
              <InterfaceText
                source={"interface.showing_visible_of_total_12567489"}
                values={{ visible: filteredGames.length, total: games.length }}
              />
            </span>
          </div>
        )}

        {/* Filter panel */}
        {showFilters && (
          <Card>
            <CardContent className="p-4 space-y-4">
              <Label className="text-sm font-semibold">
                <InterfaceText source={"interface.filters_0b3aa6ec"} />
              </Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.status_005ef20f"} />
                  </Label>
                  <Select
                    value={statusFilter}
                    onValueChange={(v) => setStatusFilter(v as GameStatus | "all")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        <InterfaceText source={"interface.all_75afe364"} />
                      </SelectItem>
                      <SelectItem value="wanted">
                        <InterfaceText source={"interface.wanted_4237dc0e"} />
                      </SelectItem>
                      <SelectItem value="owned">
                        <InterfaceText source={"interface.owned_8922a21e"} />
                      </SelectItem>
                      <SelectItem value="playing">
                        <InterfaceText source={"navigation.playing"} />
                      </SelectItem>
                      <SelectItem value="shelved">
                        <InterfaceText source={"interface.shelved_9ced02f2"} />
                      </SelectItem>
                      <SelectItem value="completed">
                        <InterfaceText source={"interface.completed_ec88aab2"} />
                      </SelectItem>
                      <SelectItem value="downloading">
                        <InterfaceText source={"interface.downloading_8d063a47"} />
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.genre_1c27eb60"} />
                  </Label>
                  <Select value={genreFilter} onValueChange={setGenreFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        <InterfaceText source={"interface.all_genres_715851e8"} />
                      </SelectItem>
                      {uniqueGenres.map((genre) => (
                        <SelectItem key={genre} value={genre}>
                          {genre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.platform_7bf2eed2"} />
                  </Label>
                  <Select value={platformFilter} onValueChange={setPlatformFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        <InterfaceText source={"interface.all_platforms_72f4cfd4"} />
                      </SelectItem>
                      {visiblePlatforms.map((platform) => (
                        <SelectItem key={platform} value={platform}>
                          {platform}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="library-linux-filter">
                    <InterfaceText source={"interface.linux_94f302bd"} />
                  </Label>
                  <LinuxFilterSelect
                    id="library-linux-filter"
                    value={linuxFilter}
                    onChange={setLinuxFilter}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="library-tag-filter">
                    <InterfaceText source={"interface.tag_f8835433"} />
                  </Label>
                  <Select value={tagFilter} onValueChange={setTagFilter}>
                    <SelectTrigger
                      id="library-tag-filter"
                      aria-label="Tag"
                      data-i18n-aria-label={"interface.tag_f8835433"}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        <InterfaceText source={"interface.all_tags_419dba15"} />
                      </SelectItem>
                      {tags.map((tag) => (
                        <SelectItem key={tag.id} value={tag.id}>
                          {tag.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 items-start border-t pt-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>
                      <InterfaceText source={"interface.min_rating_1f259b20"} />
                    </Label>
                    <span className="text-sm text-muted-foreground">
                      {minRating === null ? (
                        <InterfaceText source={"interface.any_8eb61aed"} />
                      ) : (
                        `≥ ${minRating}/10`
                      )}
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={10}
                    step={0.5}
                    value={[minRating ?? 0]}
                    onValueChange={([val]) => {
                      if (val === undefined) return;
                      setMinRating(val === 0 ? null : val);
                      if (val > 0) setShowUnratedOnly(false);
                    }}
                    disabled={showUnratedOnly}
                    aria-label="Minimum rating filter"
                    data-i18n-aria-label={"interface.minimum_rating_filter_88659dd2"}
                  />
                </div>
                <div className="flex items-center gap-2 sm:pt-7">
                  <Switch
                    id="filter-unrated-only"
                    checked={showUnratedOnly}
                    onCheckedChange={(checked) => {
                      setShowUnratedOnly(checked);
                      if (checked) setMinRating(null);
                    }}
                  />
                  <Label htmlFor="filter-unrated-only" className="cursor-pointer">
                    <InterfaceText source={"interface.unrated_only_afe55f26"} />
                  </Label>
                </div>
              </div>
              {(() => {
                const filterOverrides = [
                  {
                    id: "filter-show-shelved",
                    label: "Show shelved games",
                    checked: showShelvedOverride,
                    onCheckedChange: setShowShelvedOverride,
                    visible: userSettings?.hideShelvedByDefault ?? true,
                  },
                  {
                    id: "filter-show-owned-in-results",
                    label: "Show owned games in search results",
                    checked: showOwnedInResultsOverride,
                    onCheckedChange: setShowOwnedInResultsOverride,
                    visible: showSearchResultsOnly && (userSettings?.hideOwnedInHasResults ?? true),
                  },
                ].filter((override) => override.visible);

                return (
                  filterOverrides.length > 0 && (
                    <div className="flex flex-col sm:flex-row gap-4 items-start border-t pt-4">
                      {filterOverrides.map(({ visible: _visible, ...override }) => (
                        <LabeledSwitch key={override.id} {...override} />
                      ))}
                    </div>
                  )
                );
              })()}
            </CardContent>
          </Card>
        )}

        {filteredGames.length === 0 ? (
          (() => {
            const hasActiveFilters =
              debouncedSearchQuery.trim() ||
              statusFilter !== "all" ||
              genreFilter !== "all" ||
              platformFilter !== "all" ||
              linuxFilter !== "all" ||
              tagFilter !== "all" ||
              minRating !== null ||
              showUnratedOnly ||
              showSearchResultsOnly ||
              showDownloadsOnly ||
              (hideShelvedByDefault && games.some((g) => g.status === "shelved")) ||
              (showSearchResultsOnly &&
                hideOwnedInHasResults &&
                games.some((g) => g.status === "owned"));
            const hasSearchQuery = debouncedSearchQuery.trim();

            if (hasActiveFilters) {
              return hasSearchQuery ? (
                <div
                  data-testid="empty-state"
                  className="flex flex-col items-center justify-center py-16 px-4 text-center"
                >
                  <p className="text-lg font-medium mb-1">
                    <InterfaceText source={"interface.no_results_for_6e128b57"} />
                    {debouncedSearchQuery}
                    <InterfaceText source={"&rdquo;"} />
                  </p>
                  <p className="text-sm text-muted-foreground mb-6">
                    <InterfaceText
                      source={"interface.this_game_isn_t_in_your_library_ye_ff45435b"}
                    />
                  </p>
                  <AddGameModal initialQuery={debouncedSearchQuery}>
                    <Button size="lg" className="gap-2" data-testid="button-add-game-from-search">
                      <Plus className="w-4 h-4" />
                      <InterfaceText source={"interface.add_e4930b40"} />
                      {debouncedSearchQuery}
                      <InterfaceText source={"interface.to_collection_9406fcfb"} />
                    </Button>
                  </AddGameModal>
                </div>
              ) : (
                <div
                  data-testid="empty-state"
                  className="flex flex-col items-center justify-center py-16 px-4 text-center"
                >
                  <p className="text-lg font-medium mb-1">
                    <InterfaceText
                      source={"interface.no_games_match_your_current_filter_89d315dd"}
                    />
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <InterfaceText
                      source={"interface.try_adjusting_or_clearing_your_fil_8c522575"}
                    />
                  </p>
                  <Button variant="outline" className="mt-4" onClick={clearAllFilters}>
                    <InterfaceText source={"interface.clear_filters_240d53c9"} />
                  </Button>
                </div>
              );
            }

            return (
              <div
                data-testid="empty-state"
                className="flex flex-col items-center justify-center py-16 px-4 text-center"
              >
                <p className="text-lg font-medium mb-1">
                  <InterfaceText source={"interface.no_games_yet_58fc07a3"} />
                </p>
                <p className="text-sm text-muted-foreground mb-6">
                  <InterfaceText source={"interface.start_building_your_library_by_add_c2b3e00a"} />
                </p>
                <AddGameModal initialQuery="">
                  <Button size="lg" className="gap-2" data-testid="button-add-first-game">
                    <Plus className="w-4 h-4" />
                    <InterfaceText source={"interface.add_your_first_game_93e6e6f1"} />
                  </Button>
                </AddGameModal>
              </div>
            );
          })()
        ) : (
          <GameGrid
            games={filteredGames}
            onStatusChange={handleStatusChange}
            onToggleHidden={handleToggleHidden}
            isLoading={isLoading}
            isFetching={isFetching}
            columns={gridColumns}
            downloadSummaries={downloadSummaries}
            viewMode={viewMode}
            density={listDensity}
          />
        )}
      </div>
    </div>
  );
}
