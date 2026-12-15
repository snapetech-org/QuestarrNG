import { useState, useCallback, useEffect, useMemo } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Settings2, AlertCircle, Search } from "lucide-react";
import GameCarouselSection from "@/components/GameCarouselSection";
import { visibleIgdbPlatforms } from "@shared/platforms";
import { useHiddenMutation } from "@/hooks/use-hidden-mutation";
import { useToast } from "@/hooks/use-toast";
import { mapGameToInsertGame } from "@/lib/utils";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { addDiscoveryGameToLibrary, hideDiscoveryGame } from "@/lib/discover-hidden-mutation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import DiscoverSettingsModal from "@/components/DiscoverSettingsModal";
import { Link } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import RssFeedList from "@/components/RssFeedList";
import RssSettings from "@/components/RssSettings";
import { Rss } from "lucide-react";
import { useLocalStorageState } from "@/hooks/use-local-storage-state";
import { ACQUIRED_GAME_STATUSES, type Game, type Config, type UserSettings } from "@shared/schema";
import { type GameStatus } from "@/components/StatusBadge";
import { Input } from "@/components/ui/input";
import {
  useInterfaceLanguage,
  formatInterfaceMessage,
  getInterfaceTextDirection,
  getInterfaceTextLanguage,
  type InterfaceLanguage,
} from "@/lib/interface-locale";
import { InterfaceText } from "@/components/InterfaceText";
import LinuxFilterSelect from "@/components/LinuxFilterSelect";
import { matchesLinuxFilter, type LinuxFilterMode } from "@shared/linux-support";

const EMPTY_GAMES: Game[] = [];
const MAX_BULK_DISCOVERY_GAMES = 100;

interface BulkDiscoveryResult {
  addedCount: number;
  duplicateCount: number;
  errorCount: number;
}

function safeCatalogImageUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function toBulkDiscoveryCatalogGame(game: Game) {
  return {
    igdbId: game.igdbId ?? undefined,
    rawgId: game.rawgId ?? undefined,
    rawgSlug: game.rawgSlug ?? undefined,
    title: game.title,
    summary: game.summary?.slice(0, 20000) ?? null,
    coverUrl: safeCatalogImageUrl(game.coverUrl),
    releaseDate: game.releaseDate ?? null,
    rating: game.rating ?? null,
    aggregatedRating: game.aggregatedRating ?? null,
    platforms: game.platforms ?? undefined,
    genres: game.genres ?? undefined,
    themes: game.themes ?? undefined,
    publishers: game.publishers ?? undefined,
    developers: game.developers ?? undefined,
    screenshots: (game.screenshots ?? [])
      .flatMap((url) => {
        const safeUrl = safeCatalogImageUrl(url);
        return safeUrl ? [safeUrl] : [];
      })
      .slice(0, 100),
    earlyAccess: game.earlyAccess ?? false,
    isAdultContent: game.isAdultContent ?? false,
    isAgeRestricted: game.isAgeRestricted ?? false,
  };
}

interface Genre {
  id: number;
  name: string;
}

interface Platform {
  id: number;
  name: string;
}

// Default genres used as fallback when API fails or returns empty
// These are common game genres that provide a good starting point
const DEFAULT_GENRES: Genre[] = [
  { id: 1, name: "Action" },
  { id: 2, name: "Adventure" },
  { id: 3, name: "RPG" },
  { id: 4, name: "Strategy" },
  { id: 5, name: "Shooter" },
  { id: 6, name: "Puzzle" },
  { id: 7, name: "Racing" },
  { id: 8, name: "Sports" },
  { id: 9, name: "Simulation" },
  { id: 10, name: "Fighting" },
];

// Default platforms used as fallback when API fails or returns empty
// These represent the major gaming platforms
const DEFAULT_PLATFORMS: Platform[] = [
  { id: 1, name: "PC" },
  { id: 2, name: "PlayStation" },
  { id: 3, name: "Xbox" },
  { id: 4, name: "Nintendo" },
];

// Cache duration for relatively static data (1 hour)
const STATIC_DATA_STALE_TIME = 1000 * 60 * 60;

// Client-side stale time for discovery carousel sections.
// Aligned to the server-side Cache-Control max-age (3600s = 1 hour) so refetches
// don't happen before the server cache can serve fresh data.
const DISCOVERY_STALE_TIME = STATIC_DATA_STALE_TIME;

// 🎨 Palette: Custom SelectTrigger that shows a loading spinner.
const SelectTriggerWithSpinner = ({
  loading,
  children,
  ...props
}: React.ComponentProps<typeof SelectTrigger> & { loading: boolean }) => {
  return (
    <SelectTrigger {...props}>
      {children}
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
    </SelectTrigger>
  );
};

export default function DiscoverPage() {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  const toastText = useCallback(
    (source: string) => (language: InterfaceLanguage) => {
      const text = formatInterfaceMessage(source, {}, language);
      if (language === "en") return text;
      return (
        <span
          lang={getInterfaceTextLanguage(source, language)}
          dir={getInterfaceTextDirection(source, language)}
        >
          {text}
        </span>
      );
    },
    []
  );
  const textNode = useCallback(
    (source: string) => (
      <span lang={languageFor(source)} dir={directionFor(source)}>
        {t(source)}
      </span>
    ),
    [directionFor, languageFor, t]
  );
  const [selectedGenre, setSelectedGenre] = useState<string>("Adventure");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("PC");
  const [selectedProvider, setSelectedProvider] = useState("igdb");
  const [showSettings, setShowSettings] = useState(false);
  const [rawgSearch, setRawgSearch] = useState("");
  const [hideOwned, setHideOwned] = useLocalStorageState("discoverHideOwned", false);
  const [hideWanted, setHideWanted] = useLocalStorageState("discoverHideWanted", false);
  const [linuxFilter, setLinuxFilter] = useLocalStorageState<LinuxFilterMode>(
    "discoverLinuxFilter",
    "all"
  );
  const [bulkSelection, setBulkSelection] = useState<Map<string, Game>>(() => new Map());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  // ⚡ Bolt: Using the useDebounce hook to limit the frequency of API calls
  const debouncedGenre = useDebounce(selectedGenre, 300);
  const debouncedPlatform = useDebounce(selectedPlatform, 300);
  const debouncedRawgSearch = useDebounce(rawgSearch, 400);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: config } = useQuery<Config>({
    queryKey: ["/api/config"],
  });
  useEffect(() => {
    if (!config) return;
    if (selectedProvider === "igdb" && !config.igdb.configured) {
      setSelectedProvider(config.rawg?.configured ? "rawg" : "rss");
    } else if (selectedProvider === "rawg" && !config.rawg?.configured) {
      setSelectedProvider(config.igdb.configured ? "igdb" : "rss");
    }
  }, [config, selectedProvider]);

  const { data: userSettings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });

  // Fetch local games to filter hidden ones
  const { data: localGames = EMPTY_GAMES } = useQuery<Game[]>({
    // Same key as Library and Stats with hidden games shown: it sits under
    // ["/api/games"], so every game mutation's invalidation refreshes it.
    queryKey: ["/api/games", "", true], // We need all games to know which are hidden
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/games?includeHidden=true");
      return response.json();
    },
    enabled: !!config?.igdb.configured || !!config?.rawg?.configured,
  });

  // ⚡ Bolt: Consolidate multiple O(N) array traversals into a single pass
  const {
    hiddenIgdbIds,
    ownedIgdbIds,
    wantedIgdbIds,
    igdbToLocalIdMap,
    rawgToLocalIdMap,
    hiddenRawgIds,
    ownedRawgIds,
    wantedRawgIds,
    hiddenGames,
    linuxCompatByIgdbId,
  } = useMemo(() => {
    const hidden = new Set<number>();
    const owned = new Set<number>();
    const wanted = new Set<number>();
    const idMap = new Map<number, string>();
    const hiddenList: Game[] = [];
    const hiddenRawg = new Set<number>();
    const ownedRawg = new Set<number>();
    const wantedRawg = new Set<number>();
    const rawgIdMap = new Map<number, string>();
    const compat = new Map<number, { protonTier: string | null; deckStatus: string | null }>();

    for (const g of localGames) {
      if (g.hidden) hiddenList.push(g);

      if (g.igdbId != null) {
        idMap.set(g.igdbId, g.id);
        if (g.protonTier || g.deckStatus) {
          compat.set(g.igdbId, { protonTier: g.protonTier, deckStatus: g.deckStatus });
        }
        if (g.hidden) hidden.add(g.igdbId);
        if (
          g.status === "downloading" ||
          (ACQUIRED_GAME_STATUSES as readonly string[]).includes(g.status)
        ) {
          owned.add(g.igdbId);
        }
        if (g.status === "wanted" && !g.hidden) wanted.add(g.igdbId);
      }
      if (g.rawgId == null) continue;
      rawgIdMap.set(g.rawgId, g.id);
      if (g.hidden) hiddenRawg.add(g.rawgId);
      if (
        g.status === "downloading" ||
        (ACQUIRED_GAME_STATUSES as readonly string[]).includes(g.status)
      ) {
        ownedRawg.add(g.rawgId);
      }
      if (g.status === "wanted" && !g.hidden) wantedRawg.add(g.rawgId);
    }

    return {
      hiddenIgdbIds: hidden,
      ownedIgdbIds: owned,
      wantedIgdbIds: wanted,
      igdbToLocalIdMap: idMap,
      rawgToLocalIdMap: rawgIdMap,
      hiddenRawgIds: hiddenRawg,
      ownedRawgIds: ownedRawg,
      wantedRawgIds: wantedRawg,
      hiddenGames: hiddenList,
      linuxCompatByIgdbId: compat,
    };
  }, [localGames]);

  const selectedGameIds = useMemo(() => new Set(bulkSelection.keys()), [bulkSelection]);
  const canBulkSelect = useCallback(
    (game: Game) =>
      !(
        (game.igdbId != null && igdbToLocalIdMap.has(game.igdbId)) ||
        (game.rawgId != null && rawgToLocalIdMap.has(game.rawgId))
      ),
    [igdbToLocalIdMap, rawgToLocalIdMap]
  );
  const handleToggleBulkSelection = useCallback(
    (game: Game) => {
      if (bulkSelection.has(game.id)) {
        const nextSelection = new Map(bulkSelection);
        nextSelection.delete(game.id);
        setBulkSelection(nextSelection);
        return;
      }
      if (!canBulkSelect(game)) return;
      if (bulkSelection.size >= MAX_BULK_DISCOVERY_GAMES) {
        toast({
          description: textNode("Select up to 100 games at a time"),
        });
        return;
      }
      setBulkSelection(new Map(bulkSelection).set(game.id, game));
    },
    [bulkSelection, canBulkSelect, textNode, toast]
  );

  // Carousels cache their already-filtered lists, so their keys carry what the
  // filter depends on: tracking, hiding or changing a game's status refetches them.
  // The IDs themselves, not counts, so a swap that keeps a count still re-keys.
  const carouselFilterKey = useMemo(() => {
    const signature = (ids: Set<number>) => [...ids].sort((a, b) => a - b).join(",");
    return [
      signature(hiddenIgdbIds),
      hideOwned ? signature(ownedIgdbIds) : "owned-shown",
      hideWanted ? signature(wantedIgdbIds) : "",
      ...(linuxFilter === "all"
        ? []
        : [
            `linux-${linuxFilter}`,
            [...linuxCompatByIgdbId]
              .sort(([a], [b]) => a - b)
              .map(([id, c]) => `${id}:${c.protonTier ?? ""}:${c.deckStatus ?? ""}`)
              .join(","),
          ]),
    ];
  }, [
    hiddenIgdbIds,
    ownedIgdbIds,
    wantedIgdbIds,
    hideOwned,
    hideWanted,
    linuxFilter,
    linuxCompatByIgdbId,
  ]);
  const rawgCarouselFilterKey = useMemo(
    () => [
      ...carouselFilterKey,
      [...hiddenRawgIds].sort((a, b) => a - b).join(","),
      hideOwned ? [...ownedRawgIds].sort((a, b) => a - b).join(",") : "owned-shown",
      hideWanted ? [...wantedRawgIds].sort((a, b) => a - b).join(",") : "",
    ],
    [carouselFilterKey, hiddenRawgIds, ownedRawgIds, wantedRawgIds, hideOwned, hideWanted]
  );

  // Keep each carousel key stable until one of its own filters changes. React.memo
  // can then skip unaffected carousels when a different filter or page control moves.
  const igdbCarouselQueryKeys = useMemo(
    () => ({
      popular: ["/api/igdb/popular", ...carouselFilterKey],
      recent: ["/api/igdb/recent", ...carouselFilterKey],
      upcoming: ["/api/igdb/upcoming", ...carouselFilterKey],
    }),
    [carouselFilterKey]
  );
  const genreCarouselQueryKey = useMemo(
    () => ["/api/igdb/genre", debouncedGenre, ...carouselFilterKey],
    [debouncedGenre, carouselFilterKey]
  );
  const platformCarouselQueryKey = useMemo(
    () => ["/api/igdb/platform", debouncedPlatform, ...carouselFilterKey],
    [debouncedPlatform, carouselFilterKey]
  );
  const rawgCarouselQueryKeys = useMemo(
    () => ({
      popular: ["/api/rawg/popular", ...rawgCarouselFilterKey],
      recent: ["/api/rawg/recent", ...rawgCarouselFilterKey],
      upcoming: ["/api/rawg/upcoming", ...rawgCarouselFilterKey],
    }),
    [rawgCarouselFilterKey]
  );
  const rawgSearchCarouselQueryKey = useMemo(
    () => ["/api/rawg/search", debouncedRawgSearch, ...rawgCarouselFilterKey],
    [debouncedRawgSearch, rawgCarouselFilterKey]
  );

  const filterGames = useCallback(
    (games: Game[]) => {
      return games.filter((g: Game) => {
        const stored = g.igdbId ? linuxCompatByIgdbId.get(g.igdbId) : undefined;
        if (!matchesLinuxFilter(stored ? { ...g, ...stored } : g, linuxFilter)) return false;
        if (g.igdbId != null) {
          if (hiddenIgdbIds.has(g.igdbId)) return false;
          if (hideOwned && ownedIgdbIds.has(g.igdbId)) return false;
          if (hideWanted && wantedIgdbIds.has(g.igdbId)) return false;
        }
        if (g.rawgId != null) {
          if (hiddenRawgIds.has(g.rawgId)) return false;
          if (hideOwned && ownedRawgIds.has(g.rawgId)) return false;
          if (hideWanted && wantedRawgIds.has(g.rawgId)) return false;
        }

        return true;
      });
    },

    [
      hiddenIgdbIds,
      ownedIgdbIds,
      wantedIgdbIds,
      hiddenRawgIds,
      ownedRawgIds,
      wantedRawgIds,
      hideOwned,
      hideWanted,
      linuxFilter,
      linuxCompatByIgdbId,
    ]
  );

  // Fetch available genres with caching and error handling

  const {
    data: genres = [],

    isError: genresError,

    isFetching: isFetchingGenres,
  } = useQuery<Genre[]>({
    queryKey: ["/api/igdb/genres"],

    queryFn: async () => {
      const response = await apiRequest("GET", "/api/igdb/genres");

      return response.json();
    },

    staleTime: STATIC_DATA_STALE_TIME,

    retry: 2,
    enabled: !!config?.igdb.configured,
  });

  // Fetch available platforms with caching and error handling

  const {
    data: platforms = [],

    isError: platformsError,

    isFetching: isFetchingPlatforms,
  } = useQuery<Platform[]>({
    queryKey: ["/api/igdb/platforms"],

    queryFn: async () => {
      const response = await apiRequest("GET", "/api/igdb/platforms");

      return response.json();
    },

    staleTime: STATIC_DATA_STALE_TIME,

    retry: 2,
    enabled: !!config?.igdb.configured,
  });

  // Handle errors with toast notifications

  useEffect(() => {
    if (genresError) {
      toast({
        description: toastText("Failed to load genres, using defaults"),

        variant: "destructive",
      });
    }
  }, [genresError, toast, toastText]);

  useEffect(() => {
    if (platformsError) {
      toast({
        description: toastText("Failed to load platforms, using defaults"),

        variant: "destructive",
      });
    }
  }, [platformsError, toast, toastText]);

  // Track game mutation (for Discovery games)

  // The Platforms setting narrows this dropdown the same way it governs the
  // Library and download-dialog selectors. Kept above the IGDB-not-configured
  // early return so hook order stays stable.
  const allPlatforms = useMemo<Platform[]>(
    () => (platforms.length > 0 ? platforms : DEFAULT_PLATFORMS),
    [platforms]
  );
  const displayPlatforms = useMemo<Platform[]>(() => {
    const selectedIds = userSettings?.importPlatformIds;
    const visible = visibleIgdbPlatforms(allPlatforms, selectedIds);
    // An empty selection means "no restriction" (fall back to every platform).
    // A non-empty selection with zero overlap is a genuine result, not a
    // loading artifact -- returning it (rather than falling back) keeps this
    // in sync with the Library filter's identical distinction.
    return Array.isArray(selectedIds) && selectedIds.length > 0 ? visible : allPlatforms;
  }, [allPlatforms, userSettings?.importPlatformIds]);

  // `selectedPlatform` defaults to "PC", which the Platforms setting may not
  // include. Snap it to a listed platform so the dropdown and the carousel
  // below it never disagree about which platform is being browsed.
  useEffect(() => {
    if (config && !config.igdb.configured) return;
    if (displayPlatforms.length === 0) return;
    if (displayPlatforms.some((p) => p.name === selectedPlatform)) return;
    setSelectedPlatform(displayPlatforms[0]!.name);
  }, [config, displayPlatforms, selectedPlatform]);

  const { mutate: trackGame } = useMutation({
    mutationFn: async (game: Game) => {
      const gameData = mapGameToInsertGame(game);

      const response = await apiRequest("POST", "/api/games", {
        ...gameData,

        status: "wanted",
      });

      return response.json();
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });

      toast({ description: toastText("Game added to watchlist!") });
    },

    onError: (error: Error) => {
      if (error instanceof ApiError && error.status === 409) {
        toast({
          description: toastText("Game is already in your collection"),

          variant: "default",
        });
      } else {
        toast({
          description: toastText("Failed to track game"),

          variant: "destructive",
        });
      }
    },
  });

  const bulkAddMutation = useMutation<BulkDiscoveryResult, Error, Game[]>({
    mutationFn: async (games) => {
      const response = await apiRequest("POST", "/api/games/bulk-discovery", {
        games: games.map(toBulkDiscoveryCatalogGame),
      });
      return response.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setBulkConfirmOpen(false);
      if (result.errorCount === 0) setBulkSelection(new Map());
      toast({
        description: formatInterfaceMessage(
          "interface.bulk_add_finished_added_added_duplic_1a7a95d7",
          {
            added: result.addedCount,
            duplicates: result.duplicateCount,
            errors: result.errorCount,
          }
        ),
        variant: result.errorCount > 0 ? "destructive" : "default",
      });
    },
    onError: (error) => {
      toast({
        description: error.message || t("interface.failed_to_add_selected_games_b875e5bc"),
        variant: "destructive",
      });
    },
  });

  // Hide game mutation

  const { mutate: hideGame } = useHiddenMutation<Game>({
    mutationFn: async (game: Game) => {
      const localId =
        game.igdbId != null
          ? igdbToLocalIdMap.get(game.igdbId)
          : game.rawgId != null
            ? rawgToLocalIdMap.get(game.rawgId)
            : undefined;
      return hideDiscoveryGame(game, localId);
    },
    hiddenSuccessMessage: "interface.game_hidden_from_discovery_49a98505",
    unhiddenSuccessMessage: "interface.game_unhidden_b1ef3b12",
    errorMessage: "interface.failed_to_hide_game_9acca03f",
  });

  // Add game mutation (for status changes on Discovery games)

  const { mutate: addGame } = useMutation({
    mutationFn: async ({
      game,

      status,

      localId,
    }: {
      game: Game;

      status: GameStatus;

      localId?: string | undefined;
    }) => {
      if (localId) {
        // Update existing game status

        const response = await apiRequest("PATCH", `/api/games/${localId}/status`, {
          status,
        });

        return response.json();
      } else {
        // Add new game with status. If it is already in the library (the
        // local list was stale), update that row's status instead.
        const added = await addDiscoveryGameToLibrary(game, status);
        if (added.status === status) return added;
        const response = await apiRequest("PATCH", `/api/games/${added.id}/status`, { status });
        return response.json();
      }
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });

      toast({ description: toastText("Game added to collection successfully") });
    },

    onError: () => {
      toast({
        description: toastText("Failed to add game to collection"),

        variant: "destructive",
      });
    },
  });

  // ⚡ Bolt: Using useCallback to memoize event handlers, preventing unnecessary

  // re-renders in child components like `GameCard` that rely on stable function

  // references for their `React.memo` optimization.

  const handleStatusChange = useCallback(
    (gameId: string, newStatus: GameStatus) => {
      // Find game object in queries

      const findGameInQueries = (): Game | undefined => {
        // Search in all cached query data

        const allQueries = queryClient.getQueriesData<Game[]>({
          predicate: (query) => {
            const key = query.queryKey[0] as string;

            return key.startsWith("/api/igdb/") || key.startsWith("/api/rawg/");
          },
        });

        for (const [, data] of allQueries) {
          const game = data?.find((g) => g.id === gameId);

          if (game) return game;
        }

        return undefined;
      };

      const game = findGameInQueries();

      if (game) {
        const localId =
          game.igdbId != null
            ? igdbToLocalIdMap.get(game.igdbId)
            : game.rawgId != null
              ? rawgToLocalIdMap.get(game.rawgId)
              : undefined;

        addGame({ game, status: newStatus, localId });
      }
    },

    [queryClient, addGame, igdbToLocalIdMap, rawgToLocalIdMap]
  );

  const handleTrackGame = useCallback(
    (game: Game) => {
      trackGame(game);
    },
    [trackGame]
  );

  const handleToggleHidden = useCallback(
    (gameId: string, hidden: boolean) => {
      // We only support hiding from discovery page for now via the card button

      // Unhiding is done via settings

      if (hidden) {
        const findGameInQueries = (): Game | undefined => {
          // Search in all cached query data

          const allQueries = queryClient.getQueriesData<Game[]>({
            predicate: (query) => {
              const key = query.queryKey[0] as string;

              return key.startsWith("/api/igdb/") || key.startsWith("/api/rawg/");
            },
          });

          for (const [, data] of allQueries) {
            const game = data?.find((g) => g.id === gameId);

            if (game) return game;
          }

          return undefined;
        };

        const game = findGameInQueries();

        if (game) {
          hideGame(game);
        }
      }
    },

    [queryClient, hideGame]
  );

  // ⚡ Bolt: Memoizing fetch functions with `useCallback` ensures they have stable
  // references across re-renders. This is critical for preventing child components
  // like `GameCarouselSection` from re-rendering unnecessarily when they are
  // wrapped in `React.memo` and receive these functions as props.
  const fetchPopularGames = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/igdb/popular?limit=20");
    const games = await response.json();
    return filterGames(games);
  }, [filterGames]);

  const fetchRecentGames = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/igdb/recent?limit=20");
    const games = await response.json();
    return filterGames(games);
  }, [filterGames]);

  const fetchUpcomingGames = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/igdb/upcoming?limit=20");
    const games = await response.json();
    return filterGames(games);
  }, [filterGames]);

  const fetchGamesByGenre = useCallback(async (): Promise<Game[]> => {
    // Validate selectedGenre against known genres before making API call
    const validGenres: Genre[] = genres.length > 0 ? genres : DEFAULT_GENRES;
    const isValidGenre = validGenres.some((g: Genre) => g.name === debouncedGenre);
    if (!isValidGenre) {
      // This case should ideally not be hit if UI is synced with state
      return []; // Return empty instead of throwing to prevent crash
    }

    const response = await apiRequest(
      "GET",
      `/api/igdb/genre/${encodeURIComponent(debouncedGenre)}?limit=20`
    );
    const games = await response.json();
    return filterGames(games);
  }, [debouncedGenre, genres, filterGames]);

  const fetchGamesByPlatform = useCallback(async (): Promise<Game[]> => {
    // Validate selectedPlatform against the platforms the Platforms setting
    // leaves visible, so a stale selection cannot fetch an excluded platform.
    const validPlatforms: Platform[] = displayPlatforms;
    const isValidPlatform = validPlatforms.some((p: Platform) => p.name === debouncedPlatform);
    if (!isValidPlatform) {
      // This case should ideally not be hit if UI is synced with state
      return []; // Return empty instead of throwing to prevent crash
    }

    const response = await apiRequest(
      "GET",
      `/api/igdb/platform/${encodeURIComponent(debouncedPlatform)}?limit=20`
    );
    const games = await response.json();
    return filterGames(games);
  }, [debouncedPlatform, displayPlatforms, filterGames]);

  const fetchRawgPopular = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/rawg/popular?limit=20");
    return filterGames(await response.json());
  }, [filterGames]);
  const fetchRawgRecent = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/rawg/recent?limit=20");
    return filterGames(await response.json());
  }, [filterGames]);
  const fetchRawgUpcoming = useCallback(async (): Promise<Game[]> => {
    const response = await apiRequest("GET", "/api/rawg/upcoming?limit=20");
    return filterGames(await response.json());
  }, [filterGames]);
  const fetchRawgSearch = useCallback(async (): Promise<Game[]> => {
    const query = debouncedRawgSearch.trim();
    if (!query) return [];
    const response = await apiRequest(
      "GET",
      `/api/rawg/search?q=${encodeURIComponent(query)}&limit=20`
    );
    return filterGames(await response.json());
  }, [debouncedRawgSearch, filterGames]);

  if (config && !config.igdb.configured && !config.rawg?.configured) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
        <div className="bg-muted p-4 rounded-full">
          <AlertCircle className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="text-2xl font-bold">
          <InterfaceText source={"interface.game_metadata_provider_required_ee3be4a2"} />
        </h2>
        <p className="text-muted-foreground max-w-md">
          <InterfaceText source={"interface.configure_igdb_or_the_optional_raw_5c5d94b1"} />
        </p>
        <Link href="/settings">
          <Button>{textNode("Go to Settings")}</Button>
        </Link>
      </div>
    );
  }

  const displayGenres: Genre[] = genres.length > 0 ? genres : DEFAULT_GENRES;

  return (
    <div className="h-full w-full overflow-x-hidden overflow-y-auto" data-testid="discover-page">
      <div className="p-6 space-y-8 max-w-full">
        <Tabs value={selectedProvider} onValueChange={setSelectedProvider} className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1
                className="text-2xl font-bold tracking-tight"
                lang={languageFor("navigation.discover")}
                dir={directionFor("navigation.discover")}
              >
                {t("navigation.discover")}
              </h1>
              <p
                className="text-muted-foreground text-sm mt-0.5"
                lang={languageFor("interface.explore_popular_games_new_releases_320e855e")}
                dir={directionFor("interface.explore_popular_games_new_releases_320e855e")}
              >
                {t("interface.explore_popular_games_new_releases_320e855e")}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <LinuxFilterSelect value={linuxFilter} onChange={setLinuxFilter} />
              <TabsList>
                <TabsTrigger value="igdb" disabled={!config?.igdb.configured}>
                  <InterfaceText source={"interface.igdb_4fd0803f"} />
                </TabsTrigger>
                {config?.rawg?.configured && (
                  <TabsTrigger value="rawg">
                    <InterfaceText source={"RAWG"} />
                  </TabsTrigger>
                )}
                <TabsTrigger value="rss" className="gap-2">
                  <Rss className="h-4 w-4" /> <InterfaceText source={"interface.rss_72b67853"} />
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          {bulkSelection.size > 0 && (
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
              <p
                className="text-sm font-medium"
                lang={languageFor("interface.count_games_selected_850a42bc")}
                dir={directionFor("interface.count_games_selected_850a42bc")}
              >
                {formatInterfaceMessage("interface.count_games_selected_850a42bc", {
                  count: bulkSelection.size,
                })}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setBulkConfirmOpen(true)}
                  disabled={bulkAddMutation.isPending}
                >
                  <InterfaceText source="interface.add_selected_to_wanted_9ff97dbd" />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setBulkSelection(new Map())}
                  disabled={bulkAddMutation.isPending}
                >
                  <InterfaceText source="interface.clear_selection_50a6b1e0" />
                </Button>
              </div>
            </div>
          )}

          <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  <InterfaceText source="interface.add_selected_games_to_wanted_53ad2097" />
                </DialogTitle>
                <DialogDescription>
                  <InterfaceText source="interface.this_adds_the_selected_games_to_want_e430b3e9" />
                </DialogDescription>
              </DialogHeader>
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-3 text-sm">
                {[...bulkSelection.values()].slice(0, 10).map((game) => (
                  <li key={game.id} className="truncate">
                    {game.title}
                  </li>
                ))}
                {bulkSelection.size > 10 && (
                  <li className="text-muted-foreground">
                    {formatInterfaceMessage("interface.and_count_more_bdb1ff6a", {
                      count: bulkSelection.size - 10,
                    })}
                  </li>
                )}
              </ul>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setBulkConfirmOpen(false)}
                  disabled={bulkAddMutation.isPending}
                >
                  <InterfaceText source="interface.cancel_35afca3b" />
                </Button>
                <Button
                  onClick={() => bulkAddMutation.mutate([...bulkSelection.values()])}
                  disabled={bulkAddMutation.isPending || bulkSelection.size === 0}
                >
                  {bulkAddMutation.isPending ? (
                    <>
                      <Loader2 className="me-2 h-4 w-4 animate-spin" />
                      <InterfaceText source="interface.adding_2de56c1a" />
                    </>
                  ) : (
                    <InterfaceText source="interface.add_selected_1d8f8b75" />
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <TabsContent value="igdb" className="space-y-8">
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setShowSettings(true)}
                aria-label={t("interface.discovery_settings_c74f6d62")}
                data-i18n-aria-label={t("interface.discovery_settings_c74f6d62")}
                lang={languageFor("interface.discovery_settings_c74f6d62")}
                dir={directionFor("interface.discovery_settings_c74f6d62")}
              >
                <Settings2 className="h-4 w-4" />
                {textNode("Discovery Settings")}
              </Button>
            </div>

            <DiscoverSettingsModal
              open={showSettings}
              onOpenChange={setShowSettings}
              hiddenGames={hiddenGames}
              hideOwned={hideOwned}
              onHideOwnedChange={setHideOwned}
              hideWanted={hideWanted}
              onHideWantedChange={setHideWanted}
            />

            {/* Popular Games Section */}
            <GameCarouselSection
              title="Popular Games"
              data-i18n-title={"interface.popular_games_3ecdb331"}
              queryKey={igdbCarouselQueryKeys.popular}
              queryFn={fetchPopularGames}
              staleTime={DISCOVERY_STALE_TIME}
              onStatusChange={handleStatusChange}
              onTrackGame={handleTrackGame}
              onToggleHidden={handleToggleHidden}
              isDiscovery={true}
              selectedGameIds={selectedGameIds}
              onToggleBulkSelection={handleToggleBulkSelection}
              canBulkSelect={canBulkSelect}
            />

            {/* Recent Releases Section */}
            <GameCarouselSection
              title="Recent Releases"
              data-i18n-title={"interface.recent_releases_2b5d7358"}
              queryKey={igdbCarouselQueryKeys.recent}
              queryFn={fetchRecentGames}
              staleTime={DISCOVERY_STALE_TIME}
              onStatusChange={handleStatusChange}
              onTrackGame={handleTrackGame}
              onToggleHidden={handleToggleHidden}
              isDiscovery={true}
              selectedGameIds={selectedGameIds}
              onToggleBulkSelection={handleToggleBulkSelection}
              canBulkSelect={canBulkSelect}
            />

            {/* Upcoming Releases Section */}
            <GameCarouselSection
              title="Coming Soon"
              data-i18n-title={"interface.coming_soon_0f47ca99"}
              queryKey={igdbCarouselQueryKeys.upcoming}
              queryFn={fetchUpcomingGames}
              staleTime={DISCOVERY_STALE_TIME}
              onStatusChange={handleStatusChange}
              onTrackGame={handleTrackGame}
              onToggleHidden={handleToggleHidden}
              isDiscovery={true}
              selectedGameIds={selectedGameIds}
              onToggleBulkSelection={handleToggleBulkSelection}
              canBulkSelect={canBulkSelect}
            />

            {/* By Genre Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <h2
                  className="text-xl font-semibold"
                  lang={languageFor("interface.by_genre_16e7407b")}
                  dir={directionFor("interface.by_genre_16e7407b")}
                >
                  {t("interface.by_genre_16e7407b")}
                </h2>
                <Select value={selectedGenre} onValueChange={setSelectedGenre}>
                  <SelectTriggerWithSpinner
                    className="w-[180px]"
                    data-testid="select-genre"
                    loading={isFetchingGenres}
                  >
                    <SelectValue
                      placeholder={t("interface.select_genre_afa02ce2")}
                      data-i18n-placeholder={t("interface.select_genre_afa02ce2")}
                    />
                  </SelectTriggerWithSpinner>
                  <SelectContent>
                    {displayGenres.map((genre: Genre) => (
                      <SelectItem key={genre.id} value={genre.name}>
                        {genre.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {/* Keep the label in sync with its debounced query while the filter settles. */}
              <GameCarouselSection
                title={formatInterfaceMessage("interface.selectedgenre_games_26eebef6", {
                  selectedGenre: String(debouncedGenre ?? ""),
                })}
                data-i18n-title={formatInterfaceMessage("interface.selectedgenre_games_26eebef6", {
                  selectedGenre: String(debouncedGenre ?? ""),
                })}
                queryKey={genreCarouselQueryKey}
                queryFn={fetchGamesByGenre}
                staleTime={DISCOVERY_STALE_TIME}
                onStatusChange={handleStatusChange}
                onTrackGame={handleTrackGame}
                onToggleHidden={handleToggleHidden}
                isDiscovery={true}
                selectedGameIds={selectedGameIds}
                onToggleBulkSelection={handleToggleBulkSelection}
                canBulkSelect={canBulkSelect}
              />
            </div>

            {/* By Platform Section -- hidden entirely (not just skipped-reset)
                when the Platforms setting selects platforms with zero overlap
                against the IGDB list: otherwise the carousel would keep
                showing a stale selectedPlatform's cached results, since the
                selection-sync effect above has nothing to snap it to. */}
            {displayPlatforms.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <h2
                    className="text-xl font-semibold"
                    lang={languageFor("interface.by_platform_5b8c467f")}
                    dir={directionFor("interface.by_platform_5b8c467f")}
                  >
                    {t("interface.by_platform_5b8c467f")}
                  </h2>
                  <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
                    <SelectTriggerWithSpinner
                      className="w-[180px]"
                      data-testid="select-platform"
                      loading={isFetchingPlatforms}
                    >
                      <SelectValue
                        placeholder={t("interface.select_platform_3f01db88")}
                        data-i18n-placeholder={t("interface.select_platform_3f01db88")}
                      />
                    </SelectTriggerWithSpinner>
                    <SelectContent>
                      {displayPlatforms.map((platform: Platform) => (
                        <SelectItem key={platform.id} value={platform.name}>
                          {platform.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {/* Match the label to the same debounced platform used by its query. */}
                <GameCarouselSection
                  title={formatInterfaceMessage("interface.selectedplatform_games_797e8bc0", {
                    selectedPlatform: String(selectedPlatform ?? ""),
                  })}
                  data-i18n-title={formatInterfaceMessage(
                    "interface.selectedplatform_games_797e8bc0",
                    {
                      selectedPlatform: String(selectedPlatform ?? ""),
                    }
                  )}
                  queryKey={platformCarouselQueryKey}
                  queryFn={fetchGamesByPlatform}
                  staleTime={DISCOVERY_STALE_TIME}
                  onStatusChange={handleStatusChange}
                  onTrackGame={handleTrackGame}
                  onToggleHidden={handleToggleHidden}
                  isDiscovery={true}
                  selectedGameIds={selectedGameIds}
                  onToggleBulkSelection={handleToggleBulkSelection}
                  canBulkSelect={canBulkSelect}
                />
              </div>
            )}
          </TabsContent>

          {config?.rawg?.configured && (
            <TabsContent value="rawg" className="space-y-8">
              <div className="space-y-2">
                <label htmlFor="rawg-discover-search" className="text-sm font-medium">
                  <InterfaceText source="interface.search_rawg_games_4d5f00ff" />
                </label>
                <div className="relative max-w-xl">
                  <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="rawg-discover-search"
                    className="ps-9"
                    placeholder="Search by game title"
                    data-i18n-placeholder="interface.search_by_game_title_c6c5b926"
                    value={rawgSearch}
                    onChange={(event) => setRawgSearch(event.target.value)}
                  />
                </div>
              </div>
              {debouncedRawgSearch.trim() ? (
                <GameCarouselSection
                  title="RAWG Search Results"
                  data-i18n-title={"interface.rawg_search_results_c60afcc8"}
                  queryKey={rawgSearchCarouselQueryKey}
                  queryFn={fetchRawgSearch}
                  staleTime={DISCOVERY_STALE_TIME}
                  onStatusChange={handleStatusChange}
                  onTrackGame={handleTrackGame}
                  onToggleHidden={handleToggleHidden}
                  isDiscovery={true}
                  selectedGameIds={selectedGameIds}
                  onToggleBulkSelection={handleToggleBulkSelection}
                  canBulkSelect={canBulkSelect}
                />
              ) : (
                <>
                  <GameCarouselSection
                    title="Popular Games"
                    data-i18n-title={"interface.popular_games_3ecdb331"}
                    queryKey={rawgCarouselQueryKeys.popular}
                    queryFn={fetchRawgPopular}
                    staleTime={DISCOVERY_STALE_TIME}
                    onStatusChange={handleStatusChange}
                    onTrackGame={handleTrackGame}
                    onToggleHidden={handleToggleHidden}
                    isDiscovery={true}
                    selectedGameIds={selectedGameIds}
                    onToggleBulkSelection={handleToggleBulkSelection}
                    canBulkSelect={canBulkSelect}
                  />
                  <GameCarouselSection
                    title="Recent Releases"
                    data-i18n-title={"interface.recent_releases_2b5d7358"}
                    queryKey={rawgCarouselQueryKeys.recent}
                    queryFn={fetchRawgRecent}
                    staleTime={DISCOVERY_STALE_TIME}
                    onStatusChange={handleStatusChange}
                    onTrackGame={handleTrackGame}
                    onToggleHidden={handleToggleHidden}
                    isDiscovery={true}
                    selectedGameIds={selectedGameIds}
                    onToggleBulkSelection={handleToggleBulkSelection}
                    canBulkSelect={canBulkSelect}
                  />
                  <GameCarouselSection
                    title="Upcoming Games"
                    data-i18n-title={"interface.upcoming_games_bcda5f20"}
                    queryKey={rawgCarouselQueryKeys.upcoming}
                    queryFn={fetchRawgUpcoming}
                    staleTime={DISCOVERY_STALE_TIME}
                    onStatusChange={handleStatusChange}
                    onTrackGame={handleTrackGame}
                    onToggleHidden={handleToggleHidden}
                    isDiscovery={true}
                    selectedGameIds={selectedGameIds}
                    onToggleBulkSelection={handleToggleBulkSelection}
                    canBulkSelect={canBulkSelect}
                  />
                </>
              )}
            </TabsContent>
          )}

          <TabsContent value="rss" className="space-y-6">
            <div className="flex justify-between items-center bg-muted/30 p-4 rounded-lg">
              <div>
                <h3
                  className="font-semibold"
                  lang={languageFor("interface.rss_feed_discovery_879db693")}
                  dir={directionFor("interface.rss_feed_discovery_879db693")}
                >
                  {t("interface.rss_feed_discovery_879db693")}
                </h3>
                <p
                  className="text-sm text-muted-foreground"
                  lang={languageFor("interface.track_releases_from_your_favorite_74df79c3")}
                  dir={directionFor("interface.track_releases_from_your_favorite_74df79c3")}
                >
                  {t("interface.track_releases_from_your_favorite_74df79c3")}
                </p>
              </div>
              <RssSettings />
            </div>
            <RssFeedList />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
