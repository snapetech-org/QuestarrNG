import { getDownloadStatusSource } from "@/lib/download-status-locale";
import {
  formatRegionalNumber,
  getRegionalLocale,
  useRegionalPreference,
} from "@/lib/regional-format";
import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TagList } from "@/components/ui/tag-list";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Calendar,
  Clock,
  Star,
  Monitor,
  Gamepad2,
  Tag,
  Download,
  Eye,
  EyeOff,
  X,
  Search,
  UserRound,
  Zap,
  TrendingUp,
  HardDrive,
  CheckCircle2,
  Loader2,
  AlertCircle,
  PauseCircle,
  Trash2,
  ExternalLink,
  Users,
  Building2,
  ThumbsUp,
  FlaskConical,
  Info,
  Image,
  Link,
  File,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { FaSteam, FaRedditAlien, FaDiscord, FaWikipediaW, FaTwitch } from "react-icons/fa";
import {
  SiGogdotcom,
  SiEpicgames,
  SiProtondb,
  SiPcgamingwiki,
  SiMetacritic,
  SiItchdotio,
} from "react-icons/si";
import { NexusModsIcon } from "./NexusModsIcon";
import GameJournalTab from "./GameJournalTab";
import FileCategorySelect from "./FileCategorySelect";
import InstalledVersionField from "./InstalledVersionField";
import { getSocket } from "@/lib/socket";
import { useToast } from "@/hooks/use-toast";
import { useHiddenMutation } from "@/hooks/use-hidden-mutation";
import { useIsMobile } from "@/hooks/use-mobile";
import { type Game, type GameDownload, type ScannedGameFile } from "@shared/schema";
import { resolveTargetPlatform } from "@shared/title-utils";
import { type XrelGameStatus } from "@shared/xrel-types";
import StatusBadge, { getStatusLabel } from "./StatusBadge";
import { apiRequest } from "@/lib/queryClient";
import { cn, safeUrl, formatBytes, isDiscoveryId } from "@/lib/utils";
import { addDiscoveryGameToLibrary, hideDiscoveryGame } from "@/lib/discover-hidden-mutation";
import { carriesBaseGameVersion } from "@shared/version-utils";
import {
  formatInterfaceMessage,
  translateInterfaceLabel,
  useInterfaceLanguage,
} from "@/lib/interface-locale";
import { InterfaceText } from "@/components/InterfaceText";
import { ApiErrorDetailText } from "@/components/ApiErrorDetailText";

const GameDownloadDialog = lazy(() => import("./GameDownloadDialog"));

/** Derives the target-platform Select value, falling back to "default" for malformed or unsupported saved pairs. */
function getTargetPlatformSelectValue(
  target:
    | {
        targetPlatformId?: number | null | undefined;
        targetPlatformName?: string | null | undefined;
      }
    | null
    | undefined
): string {
  if (target?.targetPlatformId == null) return "default";
  return resolveTargetPlatform(target.targetPlatformId, target.targetPlatformName)
    ? String(target.targetPlatformId)
    : "default";
}

interface GameDetailsModalProps {
  game: Game | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ScannedGameFilesResponse {
  files: ScannedGameFile[];
  truncated: boolean;
}

const EMPTY_SCANNED_GAME_FILES: ScannedGameFile[] = [];

type GameDownloadWithDownloader = GameDownload & { downloaderName: string | null };

interface HLTBEntry {
  id: number;
  name: string;
  gameplayMain: number;
  gameplayMainExtra: number;
  gameplayCompletionist: number;
  url: string;
}

type FileDeletionResult =
  | { deleted: true; path: string | null }
  | { deleted: false; reason: "outside-library-root" | "delete-failed"; path: string };

interface IgdbPlatformOption {
  id: number;
  name: string;
}

interface NexusMod {
  mod_id: number;
  name: string;
  summary: string;
  picture_url: string | null;
  mod_downloads: number;
  mod_unique_downloads: number;
  endorsement_count: number;
  version: string;
  updated_timestamp: number;
  domain_name: string;
  user: { name: string };
}

function scoreColor(score: number): string {
  if (score >= 7.5) return "bg-emerald-600 text-white";
  if (score >= 6.0) return "bg-amber-500 text-white";
  return "bg-red-600 text-white";
}

const EXPANSION_CATEGORY_LABELS: Record<string, string> = {
  main: "Main",
  dlc: "DLC",
  update: "Updates",
  extra: "Extra",
  packs: "Packs",
};

// A tab trigger showing an icon, a label (hidden below sm, shown as a tooltip
// instead), and an optional count badge. Shared by every tab in the Game
// Details modal so the icon/label/badge/tooltip structure isn't repeated per tab.
function GameTabTrigger({
  value,
  label,
  ariaLabel = label,
  icon,
  count,
}: {
  readonly value: string;
  readonly label: string;
  readonly ariaLabel?: string;
  readonly icon: React.ReactNode;
  readonly count?: number | undefined;
}) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TabsTrigger
          value={value}
          aria-label={t(ariaLabel)}
          data-i18n-aria-label={t(ariaLabel)}
          lang={languageFor(ariaLabel)}
          dir={directionFor(ariaLabel)}
          className="gap-1.5"
        >
          {icon}
          <span className="hidden sm:inline" lang={languageFor(label)} dir={directionFor(label)}>
            {t(label)}
          </span>
          {count !== undefined && count > 0 && (
            <Badge variant="secondary" className="ms-0.5 px-1.5 py-0 text-xs">
              {count}
            </Badge>
          )}
        </TabsTrigger>
      </TooltipTrigger>
      <TooltipContent
        className="sm:hidden"
        lang={languageFor(ariaLabel)}
        dir={directionFor(ariaLabel)}
      >
        {t(ariaLabel)}
      </TooltipContent>
    </Tooltip>
  );
}

// ── Website links config ──────────────────────────────────────────────────────

type IconComponent = React.ComponentType<{ size?: number; className?: string }>;

interface SiteLinkConfig {
  label: string;
  Icon: IconComponent;
  colorClass: string;
}

const IGDB_WEBSITE_CONFIG: Record<number, SiteLinkConfig> = {
  1: {
    label: "Official Site",
    Icon: ExternalLink as IconComponent,
    colorClass: "text-blue-400",
  },
  3: {
    label: "Wikipedia",
    Icon: FaWikipediaW as IconComponent,
    colorClass: "text-gray-300",
  },
  5: {
    label: "Twitch",
    Icon: FaTwitch as IconComponent,
    colorClass: "text-purple-500",
  },
  13: {
    label: "Steam",
    Icon: FaSteam as IconComponent,
    colorClass: "text-sky-400",
  },
  14: {
    label: "Reddit",
    Icon: FaRedditAlien as IconComponent,
    colorClass: "text-orange-500",
  },
  15: { label: "itch.io", Icon: SiItchdotio as IconComponent, colorClass: "text-red-400" },
  16: {
    label: "Epic Games",
    Icon: SiEpicgames as IconComponent,
    colorClass: "text-gray-200",
  },
  17: {
    label: "GOG",
    Icon: SiGogdotcom as IconComponent,
    colorClass: "text-purple-400",
  },
  18: {
    label: "Discord",
    Icon: FaDiscord as IconComponent,
    colorClass: "text-indigo-400",
  },
};

const URL_WEBSITE_PATTERNS: Array<{ pattern: RegExp; config: SiteLinkConfig }> = [
  { pattern: /store\.steampowered\.com/i, config: IGDB_WEBSITE_CONFIG[13]! },
  { pattern: /reddit\.com/i, config: IGDB_WEBSITE_CONFIG[14]! },
  { pattern: /itch\.io/i, config: IGDB_WEBSITE_CONFIG[15]! },
  { pattern: /epicgames\.com/i, config: IGDB_WEBSITE_CONFIG[16]! },
  { pattern: /gog\.com/i, config: IGDB_WEBSITE_CONFIG[17]! },
  { pattern: /discord\.(gg|com)/i, config: IGDB_WEBSITE_CONFIG[18]! },
  { pattern: /twitch\.tv/i, config: IGDB_WEBSITE_CONFIG[5]! },
  { pattern: /wikipedia\.org/i, config: IGDB_WEBSITE_CONFIG[3]! },
];

function resolveWebsiteConfig(w: { category?: number; url: string }): SiteLinkConfig | null {
  if (w.category && IGDB_WEBSITE_CONFIG[w.category]) return IGDB_WEBSITE_CONFIG[w.category]!;
  for (const { pattern, config } of URL_WEBSITE_PATTERNS) {
    if (pattern.test(w.url)) return config;
  }
  return null;
}

function getDerivedLinks(
  game: Game,
  pcgwUrl?: string | null,
  hltbUrl?: string | null
): Array<SiteLinkConfig & { href: string }> {
  const t = encodeURIComponent(game.title);

  return [
    {
      label: "HowLongToBeat",
      Icon: Clock as IconComponent,
      colorClass: "text-yellow-400",
      href: hltbUrl ?? `https://howlongtobeat.com/?q=${t}`,
    },
    {
      label: "PCGamingWiki",
      Icon: SiPcgamingwiki as IconComponent,
      colorClass: "text-teal-400",
      href:
        pcgwUrl ??
        (game.steamAppId
          ? `https://www.pcgamingwiki.com/api/redirect?steamappid=${game.steamAppId}`
          : `https://www.pcgamingwiki.com/w/index.php?search=${t}`),
    },
    ...(game.steamAppId
      ? [
          {
            label: "ProtonDB",
            Icon: SiProtondb as IconComponent,
            colorClass: "text-orange-400",
            href: `https://www.protondb.com/app/${game.steamAppId}`,
          },
        ]
      : []),
    {
      label: "IsThereAnyDeal",
      Icon: Tag as IconComponent,
      colorClass: "text-green-400",
      href: `https://isthereanydeal.com/search/?q=${t}`,
    },
  ];
}

// ── Download status icon ──────────────────────────────────────────────────────

function DownloadStatusIcon({ status }: { status: string }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    case "downloading":
      return <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />;
    case "paused":
      return <PauseCircle className="w-4 h-4 text-amber-400" />;
    case "failed":
      return <AlertCircle className="w-4 h-4 text-red-400" />;
    default:
      return <HardDrive className="w-4 h-4 text-muted-foreground" />;
  }
}

function TrackedDownloadStatus({ status }: { status: string }) {
  const source = getDownloadStatusSource(status);
  return source !== status ? (
    <InterfaceText source={source} />
  ) : (
    <span lang="und" dir="auto">
      {status}
    </span>
  );
}

// ── Source badge ──────────────────────────────────────────────────────────────

function getSourceLabel(source: string | null | undefined): string {
  if (source === "steam") return "Steam Wishlist";
  if (source === "api") return "Via API";
  return "Added Manually";
}

function SourceBadge({ source }: { source: string | null | undefined }) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  const label = getSourceLabel(source);
  const labelProps = { lang: languageFor(label), dir: directionFor(label) } as const;
  if (source === "steam") {
    return (
      <Badge variant="outline" className="gap-1.5 text-sky-400 border-sky-400/30">
        <FaSteam size={11} />
        <span className="hidden sm:inline" {...labelProps}>
          {t(label)}
        </span>
      </Badge>
    );
  }
  if (source === "api") {
    return (
      <Badge variant="outline" className="gap-1.5 text-purple-400 border-purple-400/30">
        <Zap className="w-3 h-3" />
        <span className="hidden sm:inline" {...labelProps}>
          {t(label)}
        </span>
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1.5 text-muted-foreground">
      <UserRound className="w-3 h-3" />
      <span className="hidden sm:inline" {...labelProps}>
        {t(label)}
      </span>
    </Badge>
  );
}

interface CrackStatusContentProps {
  isLoading: boolean;
  isError: boolean;
  crackTypes: ("cracked" | "hypervisor")[] | undefined;
  testId: string;
}

function CrackStatusContent({ isLoading, isError, crackTypes, testId }: CrackStatusContentProps) {
  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground">
        <InterfaceText source={"interface.checking_xrel_3c63245a"} />
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-muted-foreground" data-testid={testId}>
        <InterfaceText source={"interface.couldn_t_check_crack_status_e3ba0169"} />
      </p>
    );
  }
  if (!crackTypes || crackTypes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid={testId}>
        <InterfaceText source={"interface.no_known_crack_yet_5a80e42d"} />
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1" data-testid={testId}>
      {crackTypes.includes("cracked") && (
        <Badge variant="secondary" className="text-xs">
          <InterfaceText source={"interface.cracked_4da0b498"} />
        </Badge>
      )}
      {crackTypes.includes("hypervisor") && (
        <Badge
          variant="outline"
          className="text-xs border-amber-500 text-amber-500 dark:text-amber-400"
        >
          <InterfaceText source={"interface.hypervisor_bypass_05479b04"} />
        </Badge>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

/** Click target for a half-star or full-star position within StarRatingInput. */
function StarHitTarget({
  ratingValue,
  currentValue,
  isRightHalf,
  onHover,
  onChange,
}: {
  ratingValue: number;
  currentValue: number | null;
  isRightHalf: boolean;
  onHover: (v: number | null) => void;
  onChange: (v: number | null) => void;
}) {
  const { language, languageFor, directionFor } = useInterfaceLanguage();
  const source = "interface.rate_rating_out_of_5_88808050";
  return (
    <button
      type="button"
      className={`absolute inset-0 ${isRightHalf ? "start-1/2 " : ""}w-1/2 z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:rounded-sm`}
      aria-label={formatInterfaceMessage(source, { rating: ratingValue / 2 }, language)}
      data-i18n-aria-label={formatInterfaceMessage(source, { rating: ratingValue / 2 }, language)}
      lang={languageFor(source)}
      dir={directionFor(source)}
      onMouseEnter={() => onHover(ratingValue)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onChange(currentValue === ratingValue ? null : ratingValue)}
    />
  );
}

/** Interactive star rating: 0.5–10 in 0.5 increments, keyboard + mouse accessible. */
function StarRatingInput({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (rating: number | null) => void;
}) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  const [hovered, setHovered] = useState<number | null>(null);
  const display = hovered ?? value;

  return (
    <fieldset className="flex items-center gap-2 border-0 p-0 sm:gap-1">
      <legend
        className="sr-only"
        lang={languageFor("interface.your_rating_5d43168f")}
        dir={directionFor("interface.your_rating_5d43168f")}
      >
        {t("interface.your_rating_5d43168f")}
      </legend>
      {[1, 2, 3, 4, 5].map((star) => {
        const fullValue = star * 2; // e.g. star=3 → fullValue=6
        const halfValue = star * 2 - 1; // e.g. star=3 → halfValue=5
        const isFull = display !== null && display >= fullValue;
        const isHalf = display !== null && display >= halfValue && display < fullValue;

        return (
          <span key={star} className="relative inline-flex w-7 h-7 sm:w-5 sm:h-5 overflow-visible">
            <StarHitTarget
              ratingValue={halfValue}
              currentValue={value}
              isRightHalf={false}
              onHover={setHovered}
              onChange={onChange}
            />
            <StarHitTarget
              ratingValue={fullValue}
              currentValue={value}
              isRightHalf={true}
              onHover={setHovered}
              onChange={onChange}
            />
            {/* Background star first so the accent star renders on top */}
            {isHalf && (
              <Star
                className="w-7 h-7 sm:w-5 sm:h-5 pointer-events-none text-muted-foreground absolute inset-0"
                aria-hidden="true"
              />
            )}
            {/* Visual star (accent-filled when full/half, muted otherwise) */}
            <Star
              className={`w-7 h-7 sm:w-5 sm:h-5 pointer-events-none transition-colors ${
                isFull
                  ? "text-accent fill-current"
                  : isHalf
                    ? "text-accent fill-current [clip-path:inset(0_50%_0_0)]"
                    : "text-muted-foreground"
              }`}
              aria-hidden="true"
            />
          </span>
        );
      })}
      {/* Always rendered so aria-live is a stable region for screen readers */}
      <span className="text-sm text-muted-foreground ms-1" aria-live="polite">
        {value !== null ? (
          <>
            {value % 2 === 0 ? value / 2 : `${Math.floor(value / 2)}.5`}/5
            <span className="sr-only"> ({value}/10)</span>
          </>
        ) : (
          <span
            lang={languageFor("interface.not_rated_9de37148")}
            dir={directionFor("interface.not_rated_9de37148")}
          >
            {t("interface.not_rated_9de37148")}
          </span>
        )}
      </span>
    </fieldset>
  );
}

export default function GameDetailsModal({ game, open, onOpenChange }: GameDetailsModalProps) {
  const { language, t, languageFor, directionFor } = useInterfaceLanguage();
  useRegionalPreference();
  const isMobile = useIsMobile();
  const [selectedScreenshotIndex, setSelectedScreenshotIndex] = useState<number | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);
  const [targetPlatformValue, setTargetPlatformValue] = useState("default");
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeFromClient, setRemoveFromClient] = useState(true);
  const [deleteFiles, setDeleteFiles] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    setActiveTab("overview");
  }, [game?.id]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // GDM-3 & GDM-4: Reset isSummaryExpanded when game changes or modal closes
  useEffect(() => {
    if (!open) {
      setIsSummaryExpanded(false);
      setSelectedScreenshotIndex(null);
      setDownloadOpen(false);
    }
  }, [open]);

  // Full reset when switching to a different game.
  useEffect(() => {
    setIsSummaryExpanded(false);
    setTargetPlatformValue(getTargetPlatformSelectValue(game));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);

  // Keep targetPlatformValue in sync with the server value for the same game
  // (e.g. after the target-platform mutation's invalidateQueries refetch lands).
  useEffect(() => {
    setTargetPlatformValue(
      getTargetPlatformSelectValue({
        targetPlatformId: game?.targetPlatformId,
        targetPlatformName: game?.targetPlatformName,
      })
    );
  }, [game?.targetPlatformId, game?.targetPlatformName]);

  useEffect(() => {
    setSelectedScreenshotIndex(null);
  }, [game?.id]);

  const screenshots = game?.screenshots ?? [];

  // Clear the selection if it falls outside the current screenshots list
  // (e.g. the list shrinks while the lightbox is open).
  useEffect(() => {
    setSelectedScreenshotIndex((index) =>
      index !== null && (index < 0 || index >= screenshots.length) ? null : index
    );
  }, [screenshots.length]);

  const showPreviousScreenshot = React.useCallback(() => {
    if (screenshots.length === 0) return;
    setSelectedScreenshotIndex((prev) =>
      prev === null ? prev : (prev - 1 + screenshots.length) % screenshots.length
    );
  }, [screenshots.length]);

  const showNextScreenshot = React.useCallback(() => {
    if (screenshots.length === 0) return;
    setSelectedScreenshotIndex((prev) => (prev === null ? prev : (prev + 1) % screenshots.length));
  }, [screenshots.length]);

  const isLightboxOpen = selectedScreenshotIndex !== null;

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        showPreviousScreenshot();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showNextScreenshot();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLightboxOpen, showPreviousScreenshot, showNextScreenshot]);

  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const handleScreenshotTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleScreenshotTouchCancel = () => {
    touchStart.current = null;
  };

  const handleScreenshotTouchEnd = (e: React.TouchEvent) => {
    if (touchStart.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    const SWIPE_THRESHOLD = 50;
    if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
    if (deltaX > SWIPE_THRESHOLD) {
      showPreviousScreenshot();
    } else if (deltaX < -SWIPE_THRESHOLD) {
      showNextScreenshot();
    }
  };

  // GDM-2: Subscribe to socket download updates and invalidate the downloads query.
  // The shared socket connection stays alive app-wide, so only register/unregister handlers here.
  useEffect(() => {
    if (!open || !game?.id) return;
    const socket = getSocket();
    const handler = (gameId: string) => {
      if (gameId === game.id) {
        queryClient.invalidateQueries({ queryKey: [`/api/games/${game.id}/downloads`] });
      }
    };
    socket.on("downloadUpdate", handler);
    return () => {
      socket.off("downloadUpdate", handler);
    };
  }, [open, game?.id, queryClient]);

  const { data: targetPlatformOptions = [] } = useQuery<IgdbPlatformOption[]>({
    queryKey: ["/api/igdb/platforms"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/igdb/platforms");
      return res.json();
    },
    enabled: open && !!game?.id && !isDiscoveryId(game.id),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const supportedTargetPlatformOptions = useMemo(() => {
    const options = targetPlatformOptions.filter(({ id, name }) => resolveTargetPlatform(id, name));
    if (
      game?.targetPlatformId &&
      game.targetPlatformName &&
      resolveTargetPlatform(game.targetPlatformId, game.targetPlatformName) &&
      !options.some(({ id }) => id === game.targetPlatformId)
    ) {
      return [{ id: game.targetPlatformId, name: game.targetPlatformName }, ...options];
    }
    return options;
  }, [targetPlatformOptions, game?.targetPlatformId, game?.targetPlatformName]);

  const { data: gameDownloads = [], isLoading: downloadsLoading } = useQuery<
    GameDownloadWithDownloader[]
  >({
    queryKey: [`/api/games/${game?.id}/downloads`],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/games/${game!.id}/downloads`);
      return res.json();
    },
    enabled: open && !!game?.id && !isDiscoveryId(game.id),
    refetchInterval: 5000,
  });

  const downloadReleaseNames = useMemo(
    () =>
      gameDownloads
        // Only downloads that really landed: a failed or pending one was never installed.
        .filter(
          (download) =>
            (download.status === "completed" || download.status === "imported") &&
            carriesBaseGameVersion(download.downloadTitle, download.category)
        )
        .map((download) => download.downloadTitle),
    [gameDownloads]
  );

  const {
    data: xrelStatus,
    isLoading: xrelStatusLoading,
    isError: xrelStatusError,
  } = useQuery<XrelGameStatus>({
    queryKey: [`/api/games/${game?.id}/xrel-status`],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/games/${game!.id}/xrel-status`);
      return res.json();
    },
    enabled: open && !!game?.id && !isDiscoveryId(game.id),
    staleTime: 5 * 60 * 1000,
  });

  const { data: nexusGameData, isError: nexusDomainError } = useQuery<{
    configured: boolean;
    domain: string | null;
  }>({
    queryKey: [`/api/nexusmods/game-domain`, game?.title],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/nexusmods/game-domain?title=${encodeURIComponent(game!.title)}`
      );
      return res.json();
    },
    enabled: open && !!game,
  });

  const nexusDomain = nexusGameData?.configured ? nexusGameData.domain : undefined;

  const { data: trendingMods = [], isLoading: trendingLoading } = useQuery<NexusMod[]>({
    queryKey: [`/api/nexusmods/trending-mods`, nexusDomain],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/nexusmods/trending-mods?domain=${encodeURIComponent(nexusDomain!)}&limit=10`
      );
      return res.json();
    },
    enabled: !!nexusDomain,
    staleTime: 60 * 60 * 1000,
  });

  // Discover and search results carry a temporary "igdb-<id>" id that the
  // game endpoints reject. Look up the library row for the same IGDB game so
  // Hide, Remove and the rating act on it instead.
  const isDiscoveryGame = isDiscoveryId(game?.id);
  const { data: libraryGames } = useQuery<Game[]>({
    queryKey: ["/api/games", "", true],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/games?includeHidden=true");
      return res.json();
    },
    enabled: open && isDiscoveryGame,
  });
  const libraryGame = useMemo(() => {
    if (!isDiscoveryGame) return game ?? undefined;
    if (game?.igdbId) return libraryGames?.find((g) => g.igdbId === game.igdbId);
    if (game?.rawgId) return libraryGames?.find((g) => g.rawgId === game.rawgId);
    return undefined;
  }, [isDiscoveryGame, game, libraryGames]);

  const removeGameMutation = useMutation({
    mutationFn: async ({
      gameId,
      removeFromClient,
      deleteFiles,
    }: {
      gameId: string;
      removeFromClient: boolean;
      deleteFiles: boolean;
    }) => {
      if (removeFromClient) {
        await Promise.allSettled(
          gameDownloads
            .filter((dl) => dl.downloaderId && dl.downloadHash)
            .map((dl) =>
              apiRequest(
                "DELETE",
                `/api/downloaders/${dl.downloaderId}/downloads/${dl.downloadHash}?deleteFiles=${deleteFiles}`
              )
            )
        );
      }
      const res = await apiRequest("DELETE", `/api/games/${gameId}?deleteFiles=${deleteFiles}`);
      const data = await res.json();
      return { fileDeletion: data.fileDeletion as FileDeletionResult | null };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      if (data?.fileDeletion?.deleted === false) {
        const reasonText =
          data.fileDeletion.reason === "outside-library-root"
            ? "stored path is outside your configured library folder"
            : "deletion failed, check server logs";
        toast({
          description: (language) =>
            formatInterfaceMessage(
              "interface.game_removed_but_files_were_not_de_744e986d",
              {
                reasonText: translateInterfaceLabel(String(reasonText ?? ""), language),
                path: String(data.fileDeletion?.path ?? ""),
              },
              language
            ),
          variant: "destructive",
        });
      } else {
        toast({ description: "Game removed from collection" });
      }
      onOpenChange(false);
    },
    onError: () => {
      toast({ description: "Failed to remove game", variant: "destructive" });
    },
  });

  const userRatingMutation = useMutation<
    void,
    Error,
    { gameId: string; userRating: number | null }
  >({
    mutationFn: async ({ gameId, userRating }) => {
      // Rating a Discover game that isn't in the library yet adds it as wanted,
      // like downloading it does.
      const targetId =
        isDiscoveryId(gameId) && game ? (await addDiscoveryGameToLibrary(game)).id : gameId;
      await apiRequest("PATCH", `/api/games/${targetId}/user-rating`, { userRating });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    },
    onError: () => {
      toast({
        description: "Failed to save your rating",
        variant: "destructive",
      });
    },
  });

  const targetPlatformMutation = useMutation({
    mutationFn: async (target: {
      targetPlatformId: number | null;
      targetPlatformName: string | null;
    }) => {
      await apiRequest("PATCH", `/api/games/${game?.id}/target-platform`, target);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      toast({ description: "Download target updated" });
    },
    onError: () => {
      setTargetPlatformValue(getTargetPlatformSelectValue(game));
      toast({
        description: "Failed to update download target",
        variant: "destructive",
      });
    },
  });

  const handleTargetPlatformChange = useCallback(
    (value: string) => {
      setTargetPlatformValue(value);
      const selected = supportedTargetPlatformOptions.find(({ id }) => String(id) === value);
      targetPlatformMutation.mutate(
        selected
          ? { targetPlatformId: selected.id, targetPlatformName: selected.name }
          : { targetPlatformId: null, targetPlatformName: null }
      );
    },
    [supportedTargetPlatformOptions, targetPlatformMutation]
  );

  const hiddenMutation = useHiddenMutation({
    hiddenSuccessMessage: "Game hidden from library",
    unhiddenSuccessMessage: "Game unhidden",
    errorMessage: "Failed to update game visibility",
  });

  const discoveryHiddenMutation = useHiddenMutation<Game>({
    mutationFn: (discoveryGame) => hideDiscoveryGame(discoveryGame, libraryGame?.id),
    hiddenSuccessMessage: "Game hidden from discovery",
    errorMessage: "Failed to hide game",
  });
  const isHidden = !!libraryGame?.hidden;
  const hideLabel = isHidden ? "Unhide" : "Hide";
  const isHiddenPending = hiddenMutation.isPending || discoveryHiddenMutation.isPending;

  const removeDownloadMutation = useMutation({
    mutationFn: async (downloadId: string) => {
      await apiRequest("DELETE", `/api/games/${game!.id}/downloads/${downloadId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/games/${game!.id}/downloads`] });
      queryClient.invalidateQueries({ queryKey: ["/api/downloads/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/pending"] });
      toast({ description: "Download record removed" });
    },
    onError: () => {
      toast({
        variant: "destructive",
        description: "Failed to remove download record",
      });
    },
  });

  const { data: pcgwData } = useQuery<{ url: string | null }>({
    queryKey: ["/api/external/pcgamingwiki", game?.steamAppId],
    queryFn: async ({ queryKey }) => {
      const [, steamAppId] = queryKey;
      const res = await apiRequest("GET", `/api/external/pcgamingwiki?steamAppId=${steamAppId}`);
      return res.json();
    },
    enabled: open && !!game?.steamAppId,
    staleTime: 24 * 60 * 60 * 1000,
  });

  const { data: hltbData } = useQuery<{ data: HLTBEntry | null }>({
    queryKey: ["/api/hltb/lookup", game?.title],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/hltb/lookup?title=${encodeURIComponent(game!.title)}`
      );
      return res.json();
    },
    enabled: open && !!game?.title,
    retry: false,
  });

  const {
    data: gameFilesResponse,
    isLoading: filesLoading,
    isError: filesError,
  } = useQuery<ScannedGameFilesResponse>({
    queryKey: [`/api/games/${game?.id}/files`],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/games/${game!.id}/files`);
      return res.json();
    },
    // The endpoint recursively scans the game's library folder, so only fetch it once the
    // Files tab is actually opened rather than on every modal open.
    enabled: open && activeTab === "files" && !!game?.id && !isDiscoveryId(game.id),
  });
  const gameFiles = gameFilesResponse?.files ?? EMPTY_SCANNED_GAME_FILES;
  const filesTruncated = gameFilesResponse?.truncated ?? false;

  const groupedGameFiles = useMemo(() => {
    const groups = new Map<string, typeof gameFiles>();
    for (const file of gameFiles) {
      const group = groups.get(file.category) ?? [];
      group.push(file);
      groups.set(file.category, group);
    }
    return groups;
  }, [gameFiles]);

  const categoryOrder = useMemo(() => {
    const known = ["main", "dlc", "update", "extra", "packs"];
    return [
      ...known,
      ...Array.from(groupedGameFiles.keys()).filter((category) => !known.includes(category)),
    ];
  }, [groupedGameFiles]);
  if (!game) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* placeholder so Radix can fire onOpenChange(false) when X is clicked */}
      </Dialog>
    );
  }

  const handleUserRatingChange = (rating: number | null) => {
    userRatingMutation.mutate({ gameId: libraryGame?.id ?? game.id, userRating: rating });
  };

  const handleToggleHidden = () => {
    if (isDiscoveryGame && !isHidden) {
      // Hiding drops the game from Discover, so close the card it was opened from.
      discoveryHiddenMutation.mutate(game, { onSuccess: () => onOpenChange(false) });
    } else if (libraryGame) {
      hiddenMutation.mutate({ gameId: libraryGame.id, hidden: !isHidden });
    }
  };

  const SUMMARY_LIMIT = 280;
  const isSummaryLong = game.summary && game.summary.length > SUMMARY_LIMIT;

  // Include Steam link derived from steamAppId if IGDB didn't provide one (category 13)
  const rawWebsites = (game.igdbWebsites ?? []) as Array<{ category: number; url: string }>;
  const igdbWebsites =
    game.steamAppId && !rawWebsites.some((w) => w.category === 13)
      ? [
          ...rawWebsites,
          { category: 13, url: `https://store.steampowered.com/app/${game.steamAppId}` },
        ]
      : rawWebsites;

  const hltbEntry = hltbData?.data;
  const hltbTimes = [
    { label: "Main Story", hours: hltbEntry?.gameplayMain ?? 0 },
    { label: "Main + Extras", hours: hltbEntry?.gameplayMainExtra ?? 0 },
    { label: "Completionist", hours: hltbEntry?.gameplayCompletionist ?? 0 },
  ].filter((entry) => entry.hours > 0);
  const derivedLinks = getDerivedLinks(game, pcgwData?.url, hltbEntry?.url);
  // Optimistic display: show pending value immediately while the mutation is in flight.
  const currentUserRating = userRatingMutation.isPending
    ? (userRatingMutation.variables?.userRating ?? null)
    : (libraryGame?.userRating ?? null);

  const detailsBody = (
    <>
      {/* ── Header ── */}
      <DialogHeader className="flex-shrink-0 pb-0 pe-8 text-start">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <DialogTitle
              className="text-2xl font-bold mb-2 leading-tight"
              data-testid={`text-game-title-${game.id}`}
              lang="und"
              dir="auto"
            >
              {game.title}
            </DialogTitle>
            <DialogDescription
              className="sr-only"
              lang={languageFor("interface.detailed_information_about_game_636bd400")}
              dir={directionFor("interface.detailed_information_about_game_636bd400")}
            >
              {formatInterfaceMessage(
                "interface.detailed_information_about_game_636bd400",
                { game: game.title },
                language
              )}
            </DialogDescription>
            <div className="flex flex-wrap items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-default">
                    <StatusBadge status={game.status} />
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  className="sm:hidden"
                  lang={languageFor(getStatusLabel(game.status))}
                  dir={directionFor(getStatusLabel(game.status))}
                >
                  {getStatusLabel(game.status)}
                </TooltipContent>
              </Tooltip>
              {game.earlyAccess && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="cursor-default">
                      <Badge className="text-xs bg-amber-500 border-amber-600 text-white gap-1">
                        <FlaskConical className="w-3 h-3" />
                        <span
                          className="hidden sm:inline"
                          lang={languageFor("interface.early_access_3a5fe28e")}
                          dir={directionFor("interface.early_access_3a5fe28e")}
                        >
                          {t("interface.early_access_3a5fe28e")}
                        </span>
                      </Badge>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent
                    className="sm:hidden"
                    lang={languageFor("interface.early_access_3a5fe28e")}
                    dir={directionFor("interface.early_access_3a5fe28e")}
                  >
                    {t("interface.early_access_3a5fe28e")}
                  </TooltipContent>
                </Tooltip>
              )}
              {game.rating !== null && game.rating !== undefined ? (
                <div className="flex items-center gap-1 text-sm">
                  <Star className="w-4 h-4 text-accent" />
                  <span data-testid={`text-rating-${game.id}`}>{game.rating}/10</span>
                </div>
              ) : null}
              {game.releaseDate && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span data-testid={`text-release-date-${game.id}`}>
                    {new Date(game.releaseDate).toLocaleDateString(getRegionalLocale(), {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </span>
                </div>
              )}
              {game.searchResultsAvailable && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className="gap-1 border-violet-500 text-violet-400 cursor-default"
                      data-testid={`badge-search-results-${game.id}`}
                    >
                      <Search className="w-3 h-3" />
                      <span
                        className="hidden sm:inline"
                        lang={languageFor("interface.results_available_d5606b5e")}
                        dir={directionFor("interface.results_available_d5606b5e")}
                      >
                        {t("interface.results_available_d5606b5e")}
                      </span>
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent
                    className="sm:hidden"
                    lang={languageFor("interface.downloads_found_on_indexers_9af1e8cd")}
                    dir={directionFor("interface.downloads_found_on_indexers_9af1e8cd")}
                  >
                    {t("interface.downloads_found_on_indexers_9af1e8cd")}
                  </TooltipContent>
                </Tooltip>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-default">
                    <SourceBadge source={game.source} />
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  className="sm:hidden"
                  lang={languageFor(getSourceLabel(game.source))}
                  dir={directionFor(getSourceLabel(game.source))}
                >
                  {t(getSourceLabel(game.source))}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
          {game.coverUrl && (
            <div className="flex-shrink-0">
              <img
                src={game.coverUrl}
                alt={formatInterfaceMessage("interface.title_cover_c9fae4f4", {
                  title: String(game.title ?? ""),
                })}
                lang="und"
                dir="auto"
                className="w-20 sm:w-32 object-cover rounded-lg shadow-md"
                style={{ aspectRatio: "3/4" }}
                data-testid={`img-cover-${game.id}`}
                data-i18n-alt={"interface.title_cover_c9fae4f4"}
                data-i18n-alt-values={JSON.stringify({ title: String(game.title ?? "") })}
              />
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2 mt-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-10 w-10 sm:h-9 sm:w-auto sm:px-3 sm:gap-2"
                aria-label={t("interface.download_6964bb19")}
                data-i18n-aria-label={t("interface.download_6964bb19")}
                lang={languageFor("interface.download_6964bb19")}
                dir={directionFor("interface.download_6964bb19")}
                onClick={() => setDownloadOpen(true)}
                data-testid="button-download-game"
              >
                <Download className="w-4 h-4" />
                <span
                  className="hidden sm:inline"
                  lang={languageFor("interface.download_6964bb19")}
                  dir={directionFor("interface.download_6964bb19")}
                >
                  {t("interface.download_6964bb19")}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent
              className="sm:hidden"
              lang={languageFor("interface.download_6964bb19")}
              dir={directionFor("interface.download_6964bb19")}
            >
              {t("interface.download_6964bb19")}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleToggleHidden}
                disabled={isHiddenPending}
                className="h-10 w-10 sm:h-9 sm:w-auto sm:px-3 sm:gap-2"
                aria-label={hideLabel}
                data-i18n-aria-label={hideLabel}
                data-testid={`button-toggle-hidden-quick-${game.id}`}
              >
                {isHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span className="hidden sm:inline">
                  {hiddenMutation.isPending ? (
                    <InterfaceText source={"interface.updating_64d870e3"} />
                  ) : game.hidden ? (
                    <InterfaceText source="interface.unhide_864b2c8a" />
                  ) : (
                    <InterfaceText source="interface.hide_e10c7bcd" />
                  )}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="sm:hidden">
              {game.hidden ? (
                <InterfaceText source={"interface.unhide_864b2c8a"} />
              ) : (
                <InterfaceText source={"interface.hide_e10c7bcd"} />
              )}
            </TooltipContent>
          </Tooltip>
          {libraryGame && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowRemoveConfirm(true)}
                  disabled={removeGameMutation.isPending}
                  className="h-10 w-10 sm:h-9 sm:w-auto sm:px-3 sm:gap-2"
                  aria-label="Remove"
                  data-i18n-aria-label={"interface.remove_21a5901d"}
                  data-testid={`button-remove-game-quick-${game.id}`}
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {removeGameMutation.isPending ? (
                      <InterfaceText source={"interface.removing_27c5a214"} />
                    ) : (
                      <InterfaceText source="interface.remove_21a5901d" />
                    )}
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                className="sm:hidden"
                lang={languageFor("interface.remove_21a5901d")}
                dir={directionFor("interface.remove_21a5901d")}
              >
                {t("interface.remove_21a5901d")}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </DialogHeader>

      {/* ── Tabs ── */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex-1 flex flex-col min-h-0 mt-4"
      >
        <TabsList className="flex-shrink-0 w-full justify-start overflow-x-auto">
          <GameTabTrigger
            value="overview"
            label="Overview"
            icon={<Info className="h-3.5 w-3.5 sm:hidden" />}
          />
          {!isDiscoveryId(game.id) && (
            <GameTabTrigger
              value="journal"
              label="Journal"
              icon={<BookOpen className="h-3.5 w-3.5 sm:hidden" />}
            />
          )}
          <GameTabTrigger
            value="downloads"
            label="Downloads"
            icon={<Download className="h-3.5 w-3.5 sm:hidden" />}
            count={gameDownloads.length}
          />
          <GameTabTrigger
            value="media"
            label="Media"
            icon={<Image className="h-3.5 w-3.5 sm:hidden" />}
            count={game.screenshots?.length}
          />
          {game.expansions && game.expansions.length > 0 && (
            <GameTabTrigger
              value="dlc"
              label="DLC"
              icon={<Layers className="h-3.5 w-3.5 sm:hidden" />}
              count={game.expansions.length}
            />
          )}
          {!isDiscoveryId(game.id) && (
            <GameTabTrigger
              value="files"
              label="Files"
              ariaLabel="Files on disk"
              icon={<File className="h-3.5 w-3.5 sm:hidden" />}
            />
          )}
          <GameTabTrigger
            value="links"
            label="Links & Ratings"
            icon={<Link className="h-3.5 w-3.5 sm:hidden" />}
          />
          {nexusDomain && (
            <GameTabTrigger
              value="mods"
              label="Mods"
              icon={<NexusModsIcon className="h-3.5 w-3.5 text-amber-500 sm:me-1" />}
            />
          )}
        </TabsList>

        {/* ── Overview tab ── */}
        <TabsContent value="overview" className="flex-1 min-h-0">
          <ScrollArea className="h-full">
            <div className="space-y-5 pe-4 pb-2">
              {/* Summary */}
              {game.summary && (
                <div>
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4" />
                    <span
                      lang={languageFor("interface.about_58e096de")}
                      dir={directionFor("interface.about_58e096de")}
                    >
                      {t("interface.about_58e096de")}
                    </span>
                  </h3>
                  <p
                    className={cn(
                      "text-sm text-muted-foreground leading-relaxed break-words [overflow-wrap:anywhere]",
                      !isSummaryExpanded && "line-clamp-3 sm:line-clamp-5"
                    )}
                    data-testid={`text-summary-${game.id}`}
                    lang="und"
                    dir="auto"
                  >
                    {game.summary}
                  </p>
                  {isSummaryLong && (
                    <Button
                      variant="link"
                      className="p-0 h-auto mt-1 font-semibold"
                      onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
                    >
                      <span
                        lang={languageFor(isSummaryExpanded ? "Show less" : "Read more")}
                        dir={directionFor(isSummaryExpanded ? "Show less" : "Read more")}
                      >
                        {t(isSummaryExpanded ? "Show less" : "Read more")}
                      </span>
                    </Button>
                  )}
                </div>
              )}

              {hltbEntry && hltbTimes.length > 0 && (
                <section
                  data-testid="section-hltb"
                  aria-label={t("interface.howlongtobeat_estimates_668e1415")}
                  data-i18n-aria-label={t("interface.howlongtobeat_estimates_668e1415")}
                  lang={languageFor("interface.howlongtobeat_estimates_668e1415")}
                  dir={directionFor("interface.howlongtobeat_estimates_668e1415")}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-semibold">
                      <Clock className="h-4 w-4 text-yellow-400" aria-hidden="true" />

                      <InterfaceText source={"HowLongToBeat"} />
                    </h3>
                    <a
                      href={safeUrl(hltbEntry.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <span
                        lang={languageFor("interface.view_title_on_hltb_bbe044e1")}
                        dir={directionFor("interface.view_title_on_hltb_bbe044e1")}
                      >
                        {formatInterfaceMessage(
                          "interface.view_title_on_hltb_bbe044e1",
                          { title: hltbEntry.name },
                          language
                        )}
                      </span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {hltbTimes.map(({ label, hours }) => (
                      <div key={label} className="rounded-md border bg-muted/30 px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          <InterfaceText source={label} />
                        </div>
                        <div
                          className="text-lg font-semibold"
                          aria-label={formatInterfaceMessage(
                            "interface.label_hours_hours_e3cb1d93",
                            { label: t(label), hours },
                            language
                          )}
                          data-i18n-aria-label={formatInterfaceMessage(
                            "interface.label_hours_hours_e3cb1d93",
                            { label: t(label), hours },
                            language
                          )}
                          lang={languageFor("interface.label_hours_hours_e3cb1d93")}
                          dir={directionFor("interface.label_hours_hours_e3cb1d93")}
                        >
                          {hours}
                          <InterfaceText source={"interface.h_ed0c3757"} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <InterfaceText source="interface.estimated_play_times_from_howlongt_5c844686" />
                  </p>
                </section>
              )}

              {/* Crack status (sourced from xREL) */}
              {!isDiscoveryId(game.id) && (
                <div>
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span
                      lang={languageFor("interface.crack_status_9d161165")}
                      dir={directionFor("interface.crack_status_9d161165")}
                    >
                      {t("interface.crack_status_9d161165")}
                    </span>
                  </h3>
                  <CrackStatusContent
                    isLoading={xrelStatusLoading}
                    isError={xrelStatusError}
                    crackTypes={xrelStatus?.crackTypes}
                    testId={`text-crack-status-${game.id}`}
                  />
                </div>
              )}

              {/* Metadata grid */}
              <div className="grid grid-cols-2 gap-4">
                {game.rating !== null && game.rating !== undefined && (
                  <div>
                    <h4
                      className="font-medium text-sm text-muted-foreground mb-1"
                      lang={languageFor("interface.igdb_score_39719cbd")}
                      dir={directionFor("interface.igdb_score_39719cbd")}
                    >
                      {t("interface.igdb_score_39719cbd")}
                    </h4>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-accent fill-current" />
                      <span className="text-sm font-medium">{game.rating}/10</span>
                    </div>
                  </div>
                )}
                {game.releaseDate && (
                  <div>
                    <h4
                      className="font-medium text-sm text-muted-foreground mb-1"
                      lang={languageFor("interface.release_date_1d144bfe")}
                      dir={directionFor("interface.release_date_1d144bfe")}
                    >
                      {t("interface.release_date_1d144bfe")}
                    </h4>
                    <p
                      className="text-sm"
                      lang="und"
                      dir="auto"
                      data-testid={`text-full-release-date-${game.id}`}
                    >
                      {new Date(game.releaseDate).toLocaleDateString(getRegionalLocale(), {
                        timeZone: "UTC",
                      })}
                    </p>
                  </div>
                )}
                {game.addedAt && (
                  <div>
                    <h4
                      className="font-medium text-sm text-muted-foreground mb-1"
                      lang={languageFor("interface.added_to_collection_964f8286")}
                      dir={directionFor("interface.added_to_collection_964f8286")}
                    >
                      {t("interface.added_to_collection_964f8286")}
                    </h4>
                    <p className="text-sm">
                      {new Date(game.addedAt).toLocaleDateString(getRegionalLocale())}
                    </p>
                  </div>
                )}
                {game.developers && game.developers.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-1 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span
                        lang={languageFor(game.developers.length > 1 ? "Developers" : "Developer")}
                        dir={directionFor(game.developers.length > 1 ? "Developers" : "Developer")}
                      >
                        {t(game.developers.length > 1 ? "Developers" : "Developer")}
                      </span>
                    </h4>
                    <p className="text-sm" lang="und" dir="auto">
                      {game.developers.join(", ")}
                    </p>
                  </div>
                )}
                {game.publishers && game.publishers.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-1 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span
                        lang={languageFor(game.publishers.length > 1 ? "Publishers" : "Publisher")}
                        dir={directionFor(game.publishers.length > 1 ? "Publishers" : "Publisher")}
                      >
                        {t(game.publishers.length > 1 ? "Publishers" : "Publisher")}
                      </span>
                    </h4>
                    <p className="text-sm" lang="und" dir="auto">
                      {game.publishers.join(", ")}
                    </p>
                  </div>
                )}
              </div>

              {/* Genres and Platforms */}
              <div className="grid grid-cols-2 gap-4">
                {game.genres && game.genres.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      <span
                        lang={languageFor("interface.genres_65d70ee9")}
                        dir={directionFor("interface.genres_65d70ee9")}
                      >
                        {t("interface.genres_65d70ee9")}
                      </span>
                    </h3>
                    <TagList
                      items={game.genres}
                      variant="secondary"
                      maxVisible={6}
                      getTestId={(g) => `badge-genre-${g.toLowerCase().replace(/\s+/g, "-")}`}
                    />
                  </div>
                )}
                {game.platforms && game.platforms.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <Monitor className="w-4 h-4" />
                      <span
                        lang={languageFor("interface.platforms_c06da773")}
                        dir={directionFor("interface.platforms_c06da773")}
                      >
                        {t("interface.platforms_c06da773")}
                      </span>
                    </h3>
                    <TagList
                      items={game.platforms}
                      variant="outline"
                      maxVisible={8}
                      getTestId={(p) => `badge-platform-${p.toLowerCase().replace(/\s+/g, "-")}`}
                    />
                  </div>
                )}
                {!isDiscoveryId(game.id) && (
                  <div>
                    <label
                      htmlFor="target-platform"
                      className="font-semibold mb-2 flex items-center gap-2"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span
                        lang={languageFor("interface.automatic_download_target_23bf8f65")}
                        dir={directionFor("interface.automatic_download_target_23bf8f65")}
                      >
                        {t("interface.automatic_download_target_23bf8f65")}
                      </span>
                    </label>
                    <Select
                      value={targetPlatformValue}
                      disabled={targetPlatformMutation.isPending}
                      onValueChange={handleTargetPlatformChange}
                    >
                      <SelectTrigger
                        id="target-platform"
                        aria-label={t("interface.automatic_download_target_23bf8f65")}
                        data-i18n-aria-label={t("interface.automatic_download_target_23bf8f65")}
                        lang={languageFor("interface.automatic_download_target_23bf8f65")}
                        dir={directionFor("interface.automatic_download_target_23bf8f65")}
                        className="w-full max-w-sm"
                      >
                        <SelectValue
                          placeholder={t("interface.use_account_default_a80d36fa")}
                          data-i18n-placeholder={t("interface.use_account_default_a80d36fa")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem
                          value="default"
                          lang={languageFor("interface.use_account_default_a80d36fa")}
                          dir={directionFor("interface.use_account_default_a80d36fa")}
                        >
                          {t("interface.use_account_default_a80d36fa")}
                        </SelectItem>
                        {supportedTargetPlatformOptions.map((platform) => (
                          <SelectItem key={platform.id} value={String(platform.id)}>
                            <span lang="und" dir="auto">
                              {platform.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p
                      className="mt-1 text-xs text-muted-foreground"
                      lang={languageFor("interface.overrides_the_account_platform_for_4d0354db")}
                      dir={directionFor("interface.overrides_the_account_platform_for_4d0354db")}
                    >
                      {t("interface.overrides_the_account_platform_for_4d0354db")}
                    </p>
                  </div>
                )}
                {!isDiscoveryId(game.id) && (
                  <InstalledVersionField
                    key={game.id}
                    gameId={game.id}
                    installedVersion={game.installedVersion ?? null}
                    releaseNames={downloadReleaseNames}
                  />
                )}
              </div>
            </div>
          </ScrollArea>
        </TabsContent>

        {/* ── Journal tab (notes, milestones, achievements, screenshots) ── */}
        <TabsContent value="journal" className="flex-1 min-h-0">
          <GameJournalTab gameId={game.id} steamAppId={game.steamAppId ?? null} />
        </TabsContent>

        {/* ── Downloads tab ── */}
        <TabsContent
          value="downloads"
          forceMount
          className="flex-1 min-h-0 data-[state=inactive]:hidden"
        >
          <ScrollArea className="h-full">
            <div className="space-y-3 pe-4 pb-2">
              {downloadsLoading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin me-2" />
                  <InterfaceText source={"interface.loading_downloads_58825058"} />
                </div>
              ) : gameDownloads.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                  <HardDrive className="w-8 h-8 opacity-40" />
                  <p
                    className="text-sm"
                    lang={languageFor("interface.no_downloads_recorded_for_this_gam_4827435a")}
                    dir={directionFor("interface.no_downloads_recorded_for_this_gam_4827435a")}
                  >
                    {t("interface.no_downloads_recorded_for_this_gam_4827435a")}
                  </p>
                </div>
              ) : (
                gameDownloads.map((dl) => (
                  <Card key={dl.id} className="bg-card/60">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <DownloadStatusIcon status={dl.status} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium leading-snug truncate">
                              {dl.downloadTitle}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                              {dl.downloaderName && (
                                <span className="text-xs text-muted-foreground">
                                  <InterfaceText source={"interface.via_69122c13"} />{" "}
                                  {dl.downloaderName}
                                </span>
                              )}
                              <Badge variant="outline" className="text-xs px-1.5 py-0">
                                <InterfaceText
                                  source={dl.downloadType === "usenet" ? "Usenet" : "Torrent"}
                                />
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                <TrackedDownloadStatus status={dl.status} />
                              </span>
                              {dl.errorMessage && (
                                <span className="text-xs text-red-400 break-words max-w-full">
                                  <ApiErrorDetailText
                                    source={dl.errorMessage}
                                    metadata={dl.errorMessageI18n}
                                    legacyApiFallback={false}
                                  />
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 flex-shrink-0">
                          <div className="text-end">
                            {dl.fileSize ? (
                              <p className="text-sm font-medium">{formatBytes(dl.fileSize)}</p>
                            ) : null}
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {dl.addedAt
                                ? new Date(dl.addedAt).toLocaleDateString(getRegionalLocale())
                                : "—"}
                            </p>
                            {dl.completedAt && (
                              <p className="text-xs text-emerald-400 mt-0.5">
                                <InterfaceText source={"interface.done_8dd31791"} />{" "}
                                {new Date(dl.completedAt).toLocaleDateString(getRegionalLocale())}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            aria-label={formatInterfaceMessage(
                              "interface.remove_download_record_downloadtit_c198790c",
                              { downloadTitle: String(dl.downloadTitle ?? "") }
                            )}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.remove_download_record_downloadtit_c198790c",
                              { downloadTitle: String(dl.downloadTitle ?? "") }
                            )}
                            disabled={
                              removeDownloadMutation.isPending &&
                              removeDownloadMutation.variables === dl.id
                            }
                            onClick={() => removeDownloadMutation.mutate(dl.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* ── Media tab ── */}
        <TabsContent
          value="media"
          forceMount
          className="flex-1 min-h-0 data-[state=inactive]:hidden"
        >
          <ScrollArea className="h-full">
            <div className="pe-4 pb-2">
              {game.screenshots && game.screenshots.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {game.screenshots.map((screenshot, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={formatInterfaceMessage(
                        "interface.open_screenshot_value_2d23d24a",
                        {
                          value: String(index + 1),
                        }
                      )}
                      className="shadcn-card overflow-hidden cursor-pointer hover-elevate rounded-xl border bg-card border-card-border text-card-foreground shadow-sm"
                      onClick={() => setSelectedScreenshotIndex(index)}
                      data-testid={`screenshot-${index}`}
                      data-i18n-aria-label={"interface.open_screenshot_value_2d23d24a"}
                      data-i18n-aria-label-values={JSON.stringify({ value: String(index + 1) })}
                    >
                      <img
                        src={screenshot}
                        alt={formatInterfaceMessage("interface.title_screenshot_value_37287400", {
                          title: String(game.title ?? ""),
                          value: String(index + 1),
                        })}
                        className="w-full h-24 object-cover"
                        data-i18n-alt={"interface.title_screenshot_value_37287400"}
                        data-i18n-alt-values={JSON.stringify({
                          title: String(game.title ?? ""),
                          value: String(index + 1),
                        })}
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                  <Monitor className="w-8 h-8 opacity-40" />
                  <p
                    className="text-sm"
                    lang={languageFor("interface.no_screenshots_available_5d0c48e6")}
                    dir={directionFor("interface.no_screenshots_available_5d0c48e6")}
                  >
                    {t("interface.no_screenshots_available_5d0c48e6")}
                  </p>
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* ── DLC tab ── */}
        {game.expansions && game.expansions.length > 0 && (
          <TabsContent
            value="dlc"
            forceMount
            className="flex-1 min-h-0 data-[state=inactive]:hidden"
          >
            <ScrollArea className="h-full">
              <div className="pe-4 pb-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {game.expansions.map((expansion) => {
                    const content = (
                      <>
                        <div className="w-full aspect-[3/4] bg-muted overflow-hidden">
                          {expansion.coverUrl ? (
                            <img
                              src={expansion.coverUrl}
                              alt={expansion.name}
                              data-i18n-alt={expansion.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Layers className="w-8 h-8 text-muted-foreground opacity-40" />
                            </div>
                          )}
                        </div>
                        <div className="p-2.5 space-y-1">
                          <p
                            className="text-sm font-medium truncate"
                            title={expansion.name}
                            data-i18n-title={expansion.name}
                          >
                            {expansion.name}
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            {expansion.releaseDate ? (
                              <span className="text-xs text-muted-foreground">
                                {new Date(expansion.releaseDate).getUTCFullYear()}
                              </span>
                            ) : (
                              <span />
                            )}
                            <Badge variant="secondary" className="px-1.5 py-0 text-xs capitalize">
                              {EXPANSION_CATEGORY_LABELS[expansion.category] ?? expansion.category}
                            </Badge>
                          </div>
                        </div>
                      </>
                    );
                    const className =
                      "shadcn-card overflow-hidden rounded-xl border bg-card border-card-border text-card-foreground shadow-sm block";
                    return expansion.igdbUrl ? (
                      <a
                        key={expansion.id}
                        href={safeUrl(expansion.igdbUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(className, "hover-elevate cursor-pointer")}
                        data-testid={`dlc-${expansion.id}`}
                      >
                        {content}
                      </a>
                    ) : (
                      <div
                        key={expansion.id}
                        className={className}
                        data-testid={`dlc-${expansion.id}`}
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        )}

        {/* ── Files tab ── */}
        <TabsContent
          value="files"
          forceMount
          className="flex-1 min-h-0 data-[state=inactive]:hidden"
        >
          <ScrollArea className="h-full">
            <div className="pe-4 pb-2">
              {filesTruncated && (
                <div
                  role="status"
                  className="mb-3 flex items-start gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground"
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    <InterfaceText source="interface.showing_a_partial_file_list_becaus_eee2b030" />
                  </span>
                </div>
              )}
              {filesLoading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin me-2" />
                  <InterfaceText source={"interface.loading_files_d1d73d72"} />
                </div>
              ) : filesError ? (
                <div className="flex items-center justify-center py-8 text-sm text-destructive">
                  <InterfaceText source={"interface.failed_to_load_files_9722817a"} />
                </div>
              ) : gameFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                  <HardDrive className="w-8 h-8 opacity-40" />
                  <p
                    className="text-sm"
                    lang={languageFor("interface.no_files_found_on_disk_4cdf687f")}
                    dir={directionFor("interface.no_files_found_on_disk_4cdf687f")}
                  >
                    {t("interface.no_files_found_on_disk_4cdf687f")}
                  </p>
                </div>
              ) : (
                (() => {
                  const groups = groupedGameFiles;
                  const hasMultipleGroups = groups.size > 1;
                  const categoryLabels: Record<string, string> = {
                    main: "Main Game",
                    dlc: "DLC & Expansions",
                    update: "Updates & Patches",
                    extra: "Extras",
                    packs: "Packs/Addons",
                  };

                  if (!hasMultipleGroups) {
                    return (
                      <div className="space-y-2">
                        {gameFiles.map((f) => (
                          <div key={f.path} className="flex items-center gap-2 text-sm py-2">
                            <File className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            <span
                              className="min-w-0 flex-1 truncate"
                              title={f.name}
                              data-i18n-title={f.name}
                            >
                              {f.name}
                            </span>
                            <FileCategorySelect gameId={game.id} file={f} />
                          </div>
                        ))}
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      {categoryOrder.map((cat) => {
                        const catFiles = groups.get(cat);
                        if (!catFiles || catFiles.length === 0) return null;
                        return (
                          <div key={cat}>
                            <h4 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">
                              {categoryLabels[cat] || cat}
                            </h4>
                            <div className="space-y-2">
                              {catFiles.map((f) => (
                                <div key={f.path} className="flex items-center gap-2 text-sm py-2">
                                  <File className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                  <span
                                    className="min-w-0 flex-1 truncate"
                                    title={f.name}
                                    data-i18n-title={f.name}
                                  >
                                    {f.name}
                                  </span>
                                  <FileCategorySelect gameId={game.id} file={f} />
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* ── Links & Ratings tab ── */}
        <TabsContent
          value="links"
          forceMount
          className="flex-1 min-h-0 data-[state=inactive]:hidden"
        >
          <ScrollArea className="h-full">
            <div className="space-y-6 pe-4 pb-2">
              {/* Ratings */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Star className="w-4 h-4" />
                  <InterfaceText source={"interface.ratings_216d42b9"} />
                </h3>
                <div className="flex flex-wrap gap-4 mb-4">
                  {game.rating !== null && game.rating !== undefined ? (
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-14 h-14 rounded-xl flex items-center justify-center text-lg font-bold ${scoreColor(game.rating)}`}
                      >
                        {formatRegionalNumber(game.rating, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-medium">
                          <Users className="w-3.5 h-3.5" />
                          <InterfaceText source={"interface.igdb_users_89e3204b"} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          <InterfaceText source={"interface.community_score_669dbd50"} />
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {game.aggregatedRating !== null && game.aggregatedRating !== undefined ? (
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-14 h-14 rounded-xl flex items-center justify-center text-lg font-bold ${scoreColor(game.aggregatedRating)}`}
                      >
                        {formatRegionalNumber(game.aggregatedRating, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-medium">
                          <SiMetacritic size={14} />
                          <InterfaceText source={"interface.critics_aa1934ca"} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          <InterfaceText source={"interface.aggregate_score_e8abb42a"} />
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
                <div data-testid="section-user-rating">
                  <h4
                    className="font-medium text-sm text-muted-foreground mb-2"
                    lang={languageFor("interface.your_rating_5d43168f")}
                    dir={directionFor("interface.your_rating_5d43168f")}
                  >
                    {t("interface.your_rating_5d43168f")}
                  </h4>
                  <StarRatingInput value={currentUserRating} onChange={handleUserRatingChange} />
                </div>
              </div>

              {[game.timeToBeatHastily, game.timeToBeatNormally, game.timeToBeatCompletely].some(
                (value) => value != null
              ) && (
                <div data-testid="section-time-to-beat">
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    <InterfaceText source={"interface.time_to_beat_687ab063"} />
                  </h3>
                  <div className="flex flex-wrap gap-4">
                    {[
                      { label: "Hastily", value: game.timeToBeatHastily },
                      { label: "Normally", value: game.timeToBeatNormally },
                      { label: "Completely", value: game.timeToBeatCompletely },
                    ]
                      .filter(
                        (entry): entry is { label: string; value: number } => entry.value != null
                      )
                      .map((entry) => (
                        <div key={entry.label} className="flex items-center gap-3">
                          <div className="w-14 h-14 rounded-xl flex items-center justify-center text-sm font-bold bg-muted">
                            {formatRegionalNumber(entry.value, { maximumFractionDigits: 1 })}
                            <InterfaceText source={"interface.h_ed0c3757"} />
                          </div>
                          <div>
                            <div className="text-sm font-medium">
                              <InterfaceText source={entry.label} />
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              <InterfaceText source={"interface.estimated_hours_igdb_54ef8b53"} />
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div>
                {/* IGDB website links */}
                {igdbWebsites.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <ExternalLink className="w-4 h-4" />
                      <InterfaceText source={"interface.official_store_pages_bbd8cd9f"} />
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {igdbWebsites
                        .map((w) => ({ w, cfg: resolveWebsiteConfig(w) }))
                        .filter(({ cfg }) => cfg !== null)
                        .map(({ w, cfg }, i) => {
                          const { Icon, colorClass, label } = cfg!;
                          return (
                            <Tooltip key={i}>
                              <TooltipTrigger asChild>
                                <a href={safeUrl(w.url)} target="_blank" rel="noopener noreferrer">
                                  <Button variant="outline" size="sm" className="gap-2 h-10 sm:h-9">
                                    <Icon size={16} className={colorClass} />
                                    <span className="hidden sm:inline">
                                      <InterfaceText source={label} />
                                    </span>
                                  </Button>
                                </a>
                              </TooltipTrigger>
                              <TooltipContent className="sm:hidden">
                                <InterfaceText source={label} />
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Derived community links */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    <InterfaceText source={"interface.community_resources_a495dfc3"} />
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {derivedLinks.map((link, i) => (
                      <Tooltip key={i}>
                        <TooltipTrigger asChild>
                          <a href={safeUrl(link.href)} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" size="sm" className="gap-2 h-10 sm:h-9">
                              <link.Icon size={16} className={link.colorClass} />
                              <span className="hidden sm:inline">
                                <InterfaceText source={link.label} />
                              </span>
                            </Button>
                          </a>
                        </TooltipTrigger>
                        <TooltipContent className="sm:hidden">
                          <InterfaceText source={link.label} />
                        </TooltipContent>
                      </Tooltip>
                    ))}
                    {/* NexusMods: direct link when configured + found, fallback search when unconfigured or on error */}
                    {(nexusGameData || nexusDomainError) &&
                      (nexusDomain ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a
                              href={safeUrl(`https://www.nexusmods.com/${nexusDomain}/mods/`)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button variant="outline" size="sm" className="gap-2 h-10 sm:h-9">
                                <NexusModsIcon size={16} className="text-amber-500" />
                                <span className="hidden sm:inline">
                                  <InterfaceText source={"interface.nexusmods_25bab58d"} />
                                </span>
                              </Button>
                            </a>
                          </TooltipTrigger>
                          <TooltipContent className="sm:hidden">
                            <InterfaceText source={"interface.nexusmods_25bab58d"} />
                          </TooltipContent>
                        </Tooltip>
                      ) : !nexusGameData?.configured || nexusDomainError ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a
                              href={safeUrl(
                                `https://www.nexusmods.com/games?keyword=${encodeURIComponent(game.title)}`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button variant="outline" size="sm" className="gap-2 h-10 sm:h-9">
                                <NexusModsIcon size={16} className="text-amber-500" />
                                <span className="hidden sm:inline">
                                  <InterfaceText source={"interface.nexusmods_25bab58d"} />
                                </span>
                              </Button>
                            </a>
                          </TooltipTrigger>
                          <TooltipContent className="sm:hidden">
                            <InterfaceText source={"interface.nexusmods_25bab58d"} />
                          </TooltipContent>
                        </Tooltip>
                      ) : null)}
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        </TabsContent>

        {/* ── Mods tab ── */}
        {nexusDomain && (
          <TabsContent value="mods" className="flex-1 min-h-0">
            <ScrollArea className="h-full">
              <div className="space-y-4 pe-4 pb-2">
                <h3 className="font-semibold flex items-center gap-2">
                  <NexusModsIcon className="w-4 h-4 text-amber-500" />
                  <InterfaceText source={"interface.trending_mods_on_nexus_mods_ab546166"} />
                </h3>
                {trendingLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
                    ))}
                  </div>
                ) : trendingMods.length === 0 ? (
                  <p
                    className="text-sm text-muted-foreground"
                    lang={languageFor("interface.no_trending_mods_found_7b89c1be")}
                    dir={directionFor("interface.no_trending_mods_found_7b89c1be")}
                  >
                    {t("interface.no_trending_mods_found_7b89c1be")}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {trendingMods.map((mod) => (
                      <a
                        key={mod.mod_id}
                        href={safeUrl(
                          `https://www.nexusmods.com/${nexusDomain}/mods/${mod.mod_id}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group"
                      >
                        <Card className="overflow-hidden hover:ring-1 hover:ring-amber-500 transition-all">
                          <CardContent className="p-0 flex gap-3">
                            {mod.picture_url ? (
                              <img
                                src={mod.picture_url}
                                alt={mod.name}
                                data-i18n-alt={mod.name}
                                className="w-20 h-20 object-cover flex-shrink-0"
                              />
                            ) : (
                              <div className="w-20 h-20 flex-shrink-0 bg-muted flex items-center justify-center">
                                <NexusModsIcon className="w-6 h-6 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0 py-2 pe-2">
                              <p className="text-sm font-medium truncate group-hover:text-amber-400 transition-colors">
                                {mod.name}
                              </p>
                              {mod.summary && (
                                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                                  {mod.summary}
                                </p>
                              )}
                              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Download className="w-3 h-3" />
                                  {(mod.mod_unique_downloads ?? 0).toLocaleString(
                                    getRegionalLocale()
                                  )}
                                </span>
                                <span className="flex items-center gap-1">
                                  <ThumbsUp className="w-3 h-3" />
                                  {(mod.endorsement_count ?? 0).toLocaleString(getRegionalLocale())}
                                </span>
                                {mod.user?.name && (
                                  <span className="truncate">
                                    <InterfaceText source={"interface.by_542bcc94"} />{" "}
                                    {mod.user.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        )}
      </Tabs>
    </>
  );

  return (
    <TooltipProvider>
      {isMobile ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="fullscreen"
            className="flex flex-col overflow-hidden gap-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            {detailsBody}
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            className="max-w-4xl max-h-[95svh] sm:max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {detailsBody}
          </DialogContent>
        </Dialog>
      )}

      {/* Screenshot Lightbox */}
      {selectedScreenshotIndex !== null &&
        screenshots[selectedScreenshotIndex] &&
        (() => {
          const lightboxImage = (
            <div
              className={cn(
                "relative flex justify-center items-center",
                isMobile && "flex-1 min-h-0"
              )}
              onTouchStart={handleScreenshotTouchStart}
              onTouchEnd={handleScreenshotTouchEnd}
              onTouchCancel={handleScreenshotTouchCancel}
            >
              {screenshots.length > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="absolute start-1 sm:start-2 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full shadow-lg"
                  onClick={showPreviousScreenshot}
                  aria-label={t("interface.previous_screenshot_d2fbbbec")}
                  data-i18n-aria-label={t("interface.previous_screenshot_d2fbbbec")}
                  lang={languageFor("interface.previous_screenshot_d2fbbbec")}
                  dir={directionFor("interface.previous_screenshot_d2fbbbec")}
                  data-testid="screenshot-lightbox-prev"
                >
                  <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
                </Button>
              )}
              <img
                src={screenshots[selectedScreenshotIndex]}
                alt={formatInterfaceMessage(
                  "interface.screenshot_of_game_126a19fc",
                  { game: game.title },
                  language
                )}
                data-i18n-alt={formatInterfaceMessage(
                  "interface.screenshot_of_game_126a19fc",
                  { game: game.title },
                  language
                )}
                lang={languageFor("interface.screenshot_of_game_126a19fc")}
                dir={directionFor("interface.screenshot_of_game_126a19fc")}
                className={cn(
                  "max-w-full object-contain rounded-lg select-none",
                  isMobile ? "max-h-full" : "max-h-[70vh]"
                )}
                data-testid="screenshot-lightbox"
                draggable={false}
              />
              {screenshots.length > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="absolute end-1 sm:end-2 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full shadow-lg"
                  onClick={showNextScreenshot}
                  aria-label={t("interface.next_screenshot_5ce8402c")}
                  data-i18n-aria-label={t("interface.next_screenshot_5ce8402c")}
                  lang={languageFor("interface.next_screenshot_5ce8402c")}
                  dir={directionFor("interface.next_screenshot_5ce8402c")}
                  data-testid="screenshot-lightbox-next"
                >
                  <ChevronRight className="w-5 h-5 rtl:rotate-180" />
                </Button>
              )}
            </div>
          );

          const lightboxCounter = screenshots.length > 1 && (
            <p
              className="text-center text-sm text-muted-foreground flex-shrink-0"
              data-testid="screenshot-lightbox-counter"
              aria-live="polite"
              role="status"
            >
              {selectedScreenshotIndex + 1} / {screenshots.length}
            </p>
          );

          return isMobile ? (
            <Sheet
              open={selectedScreenshotIndex !== null}
              onOpenChange={() => setSelectedScreenshotIndex(null)}
            >
              <SheetContent
                side="fullscreen"
                className="flex flex-col gap-4 bg-black/95 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              >
                <SheetHeader>
                  <SheetTitle>
                    {formatInterfaceMessage(
                      "interface.screenshot_current_of_total_2a1e8d7d",
                      { current: selectedScreenshotIndex + 1, total: screenshots.length },
                      language
                    )}
                  </SheetTitle>
                  <SheetDescription
                    className="sr-only"
                    lang={languageFor("interface.full_size_game_screenshot_83eeba4b")}
                    dir={directionFor("interface.full_size_game_screenshot_83eeba4b")}
                  >
                    {t("interface.full_size_game_screenshot_83eeba4b")}
                  </SheetDescription>
                </SheetHeader>
                {lightboxImage}
                {lightboxCounter}
              </SheetContent>
            </Sheet>
          ) : (
            <Dialog
              open={selectedScreenshotIndex !== null}
              onOpenChange={() => setSelectedScreenshotIndex(null)}
            >
              <DialogContent className="max-w-4xl">
                <DialogHeader>
                  <DialogTitle>
                    {formatInterfaceMessage(
                      "interface.screenshot_current_of_total_2a1e8d7d",
                      { current: selectedScreenshotIndex + 1, total: screenshots.length },
                      language
                    )}
                  </DialogTitle>
                  <DialogDescription
                    className="sr-only"
                    lang={languageFor("interface.full_size_game_screenshot_83eeba4b")}
                    dir={directionFor("interface.full_size_game_screenshot_83eeba4b")}
                  >
                    {t("interface.full_size_game_screenshot_83eeba4b")}
                  </DialogDescription>
                </DialogHeader>
                {lightboxImage}
                {lightboxCounter}
              </DialogContent>
            </Dialog>
          );
        })()}

      {downloadOpen && (
        <Suspense fallback={null}>
          <GameDownloadDialog game={game} open={downloadOpen} onOpenChange={setDownloadOpen} />
        </Suspense>
      )}

      <AlertDialog open={showRemoveConfirm} onOpenChange={setShowRemoveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle
              lang={languageFor("interface.remove_game_095ea616")}
              dir={directionFor("interface.remove_game_095ea616")}
            >
              {t("interface.remove_game_095ea616")}
            </AlertDialogTitle>
            <AlertDialogDescription
              lang={languageFor("interface.this_will_remove_game_from_your_li_b280beb8")}
              dir={directionFor("interface.this_will_remove_game_from_your_li_b280beb8")}
            >
              {formatInterfaceMessage(
                "interface.this_will_remove_game_from_your_li_b280beb8",
                { game: game?.title ?? "" },
                language
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(gameDownloads.some((dl) => dl.downloaderId && dl.downloadHash) ||
            game?.libraryPath) && (
            <div className="space-y-3 py-1">
              {gameDownloads.some((dl) => dl.downloaderId && dl.downloadHash) && (
                <label className="flex items-start gap-3 cursor-pointer">
                  <Checkbox
                    checked={removeFromClient}
                    onCheckedChange={(checked) => setRemoveFromClient(!!checked)}
                  />
                  <div>
                    <div
                      className="text-sm font-medium leading-none"
                      lang={languageFor("interface.remove_from_download_client_2292f2b8")}
                      dir={directionFor("interface.remove_from_download_client_2292f2b8")}
                    >
                      {t("interface.remove_from_download_client_2292f2b8")}
                    </div>
                    <div
                      className="text-xs text-muted-foreground mt-1"
                      lang={languageFor("interface.removes_the_format_metadata_from_y_da6be94b")}
                      dir={directionFor("interface.removes_the_format_metadata_from_y_da6be94b")}
                    >
                      {formatInterfaceMessage(
                        "interface.removes_the_format_metadata_from_y_da6be94b",
                        {
                          format:
                            gameDownloads.some((dl) => dl.downloadType === "usenet") &&
                            gameDownloads.some((dl) => dl.downloadType !== "usenet")
                              ? "torrent/NZB"
                              : gameDownloads.some((dl) => dl.downloadType === "usenet")
                                ? ".nzb"
                                : ".torrent",
                        },
                        language
                      )}
                    </div>
                  </div>
                </label>
              )}
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={deleteFiles}
                  onCheckedChange={(checked) => setDeleteFiles(!!checked)}
                />
                <div>
                  <div
                    className="text-sm font-medium leading-none"
                    lang={languageFor("interface.delete_downloaded_files_from_disk_d71879bd")}
                    dir={directionFor("interface.delete_downloaded_files_from_disk_d71879bd")}
                  >
                    {t("interface.delete_downloaded_files_from_disk_d71879bd")}
                  </div>
                  <div
                    className="text-xs text-muted-foreground mt-1"
                    lang={languageFor("interface.permanently_removes_the_game_files_ffd66df5")}
                    dir={directionFor("interface.permanently_removes_the_game_files_ffd66df5")}
                  >
                    {t("interface.permanently_removes_the_game_files_ffd66df5")}
                  </div>
                </div>
              </label>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel
              lang={languageFor("interface.cancel_35afca3b")}
              dir={directionFor("interface.cancel_35afca3b")}
            >
              {t("interface.cancel_35afca3b")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!libraryGame) return;
                // The file and download-client options above are only offered for
                // library games; from a Discover card, remove the library row alone.
                removeGameMutation.mutate(
                  isDiscoveryGame
                    ? { gameId: libraryGame.id, removeFromClient: false, deleteFiles: false }
                    : { gameId: libraryGame.id, removeFromClient, deleteFiles }
                );
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <span
                lang={languageFor("interface.remove_21a5901d")}
                dir={directionFor("interface.remove_21a5901d")}
              >
                {t("interface.remove_21a5901d")}
              </span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
