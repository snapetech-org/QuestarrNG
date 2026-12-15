import { ServiceMessageError } from "@shared/service-messages";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { normalizeNotificationLanguage } from "@shared/notification-language";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Server,
  Key,
  RefreshCw,
  Search,
  Download,
  AlertCircle,
  Eye,
  EyeOff,
  Newspaper,
  Lock,
  Calendar,
  ShieldCheck,
  ShieldAlert,
  Upload,
  Gamepad2,
  Ban,
  Trash2,
  Bell,
  Monitor,
  Radio,
  Sparkles,
  FlaskConical,
  Archive,
  Filter,
} from "lucide-react";
import { NexusModsIcon } from "@/components/NexusModsIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PathBrowser } from "@/components/PathBrowser";
import { BilingualLocaleName } from "@/components/BilingualLocaleName";
import { InterfaceLanguageSelect } from "@/components/InterfaceLanguageSelect";
import { InterfaceText } from "@/components/InterfaceText";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, apiRequest, clearSearchCache, throwIfResNotOk } from "@/lib/queryClient";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ApiKeysCard } from "@/components/ApiKeysCard";
import { SteamPlaytimeSync } from "@/components/SteamPlaytimeSync";
import { LibraryIntegrityCard } from "@/components/LibraryIntegrityCard";
import AutoDownloadRulesSettings from "@/components/AutoDownloadRulesSettings";
import PreferredReleaseGroupsSettings from "@/components/PreferredReleaseGroupsSettings";
import ReleaseNameBlacklistSettings from "@/components/ReleaseNameBlacklistSettings";
import ReleaseScoringSettings from "@/components/ReleaseScoringSettings";
import { useLocalStorageState } from "@/hooks/use-local-storage-state";
import {
  getRegionalLocale,
  REGIONAL_FORMAT_OPTIONS,
  setRegionalPreference,
  useRegionalPreference,
} from "@/lib/regional-format";
import { GHOST_UNLOCK_KEY } from "@/lib/ghost-mode";
import {
  translateInterfaceLabel,
  formatInterfaceMessage,
  useInterfaceLanguage,
} from "@/lib/interface-locale";
import {
  THEMES,
  THEME_CONFIGS,
  THEME_KEY,
  type Theme,
  getCurrentTheme,
  migrateLegacyTheme,
  applyThemeClass,
  setTheme,
} from "@/lib/theme-mode";
import PasswordSettings from "@/components/PasswordSettings";
import {
  downloadRulesSchema,
  DEFAULT_NOTIFICATION_PREFERENCES,
  downloaderDebugLoggingResponseSchema,
  type Config,
  type UserSettings,
  type DownloadRules,
  type NotificationPreferences,
  type NotificationEvent,
  type DownloaderDebugLoggingResponse,
  type ReleaseBlacklist,
  type UpgradePolicy,
  DEFAULT_UPGRADE_POLICY,
  resolveUpgradePolicy,
} from "@shared/schema";
import { parseJsonStringArray, CANONICAL_PLATFORMS } from "@shared/title-utils";
import {
  isLinuxAutoSearchPolicy,
  LINUX_AUTO_SEARCH_POLICIES,
  LINUX_AUTO_SEARCH_POLICY_LABELS,
  type LinuxAutoSearchPolicy,
} from "@shared/linux-support";
import PlatformsSettings from "@/components/PlatformsSettings";
import ImportSettings from "@/components/ImportSettings";
import { IgdbHelpPopover, IgdbTestConnectionButton } from "@/components/IgdbCredentialsHelper";
import { useLocation } from "wouter";
import { SteamLibraryImport } from "@/components/SteamLibraryImport";
import { ItchLibraryImport } from "@/components/ItchLibraryImport";
import { SteamApiKeySettings } from "@/components/SteamApiKeySettings";
import { TagsSettings } from "@/components/TagsSettings";
import { AchievementsSettings } from "@/components/AchievementsSettings";
import WebhookSubscriptionsCard from "@/components/WebhookSubscriptionsCard";
import {
  legacySettingsSlug,
  SETTINGS_PAGES,
  settingsPageFromPath,
  settingsPagePath,
} from "@/lib/settings-pages";
import { routePaths } from "@/lib/routes";

interface CertInfo {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  selfSigned: boolean;
  valid: boolean;
}
const NOTIFICATION_EVENT_ROWS: { key: NotificationEvent; label: string; group: string }[] = [
  { key: "gameReleased", label: "Game Released", group: "library" },
  { key: "gameDelayed", label: "Game Delayed", group: "library" },
  { key: "downloadCompleted", label: "Download Completed", group: "downloads" },
  { key: "downloadFailed", label: "Download Aborted", group: "downloads" },
  { key: "autoDownload", label: "Auto-Download Started", group: "downloads" },
  { key: "gameAvailable", label: "Game Found on Indexer", group: "downloads" },
  {
    key: "multipleResults",
    label: "Multiple Releases Found",
    group: "downloads",
  },
  {
    key: "gameUpdates",
    label: "Game Updates and New Packs/Add-ons",
    group: "downloads",
  },
  { key: "xrelRelease", label: "Scene/P2P Release (xREL)", group: "integrations" },
  { key: "steamSync", label: "Steam Wishlist Synced", group: "integrations" },
  {
    key: "libraryIntegrity",
    label: "Library Integrity Problems",
    group: "system",
  },
  { key: "errorDetected", label: "Error Detected", group: "system" },
];

function isHttpUrl(value: string): boolean {
  try {
    return new URL(value.trim()).protocol === "http:";
  } catch {
    return false;
  }
}

function SettingsToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: React.ReactNode;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {typeof label === "string" ? (
            <span lang={languageFor(label)} dir={directionFor(label)}>
              {t(label)}
            </span>
          ) : (
            label
          )}
        </Label>
        <p
          className="text-xs text-muted-foreground"
          lang={languageFor(description)}
          dir={directionFor(description)}
        >
          {t(description)}
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

function SettingsSaveButton({
  onClick,
  pending,
  icon: Icon,
  label,
}: {
  onClick: () => void;
  pending: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <div className="flex justify-end pt-4 border-t">
      <Button onClick={onClick} disabled={pending} className="gap-2">
        {pending ? (
          <>
            <RefreshCw className="h-4 w-4 motion-safe:animate-spin" />
            <span
              lang={languageFor("interface.saving_1ee0c88f")}
              dir={directionFor("interface.saving_1ee0c88f")}
            >
              {t("interface.saving_1ee0c88f")}
            </span>
          </>
        ) : (
          <>
            <Icon className="h-4 w-4" />
            <span lang={languageFor(label)} dir={directionFor(label)}>
              {t(label)}
            </span>
          </>
        )}
      </Button>
    </div>
  );
}

function SettingsFilterCard({
  icon: Icon,
  title,
  description,
  onSave,
  savePending,
  saveIcon,
  saveLabel,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  onSave: () => void;
  savePending: boolean;
  saveIcon: React.ComponentType<{ className?: string }>;
  saveLabel: string;
  children: React.ReactNode;
}) {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-3">
          <Icon className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg" lang={languageFor(title)} dir={directionFor(title)}>
            {t(title)}
          </CardTitle>
        </div>
        <CardDescription lang={languageFor(description)} dir={directionFor(description)}>
          {t(description)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {children}
        <SettingsSaveButton
          onClick={onSave}
          pending={savePending}
          icon={saveIcon}
          label={saveLabel}
        />
      </CardContent>
    </Card>
  );
}

/**
 * Configures application preferences, integrations, notifications, account security, and system maintenance settings.
 */
export default function SettingsPage() {
  const [location, navigate] = useLocation();
  const [platformTabActive, setPlatformTabActive] = useState(
    () => new URLSearchParams(window.location.search).get("tab") === "platforms"
  );
  const legacySlug = legacySettingsSlug(window.location.search, window.location.hash);
  const legacyTab = new URLSearchParams(window.location.search).get("tab");
  const currentSettingsPage =
    settingsPageFromPath(location) ?? SETTINGS_PAGES.find((page) => page.slug === legacySlug);
  const selectedSettingsTab = platformTabActive
    ? "platforms"
    : currentSettingsPage?.id === "scoring"
      ? "discovery"
      : (currentSettingsPage?.id ?? "appearance");

  useEffect(() => {
    setPlatformTabActive(new URLSearchParams(window.location.search).get("tab") === "platforms");
  }, [location]);

  useEffect(() => {
    if (location !== "/settings") return;
    const section = legacySlug ?? "general";
    const legacyPlatformTab = legacyTab === "platforms" ? "?tab=platforms" : "";
    navigate(`${settingsPagePath(section)}${legacyPlatformTab}${window.location.hash}`, {
      replace: true,
    });
  }, [legacySlug, legacyTab, location, navigate]);
  const { toast } = useToast();
  const { language, setLanguage, t, languageFor, directionFor } = useInterfaceLanguage();
  const queryClient = useQueryClient();

  const [ghostUnlocked] = useLocalStorageState(GHOST_UNLOCK_KEY, false);
  const regionalFormat = useRegionalPreference();
  const selectedRegionalFormatOption = REGIONAL_FORMAT_OPTIONS.find(
    (option) => option.value === regionalFormat
  );
  const renderRegionalFormatLabel = (option: (typeof REGIONAL_FORMAT_OPTIONS)[number]) =>
    option.value === "system" ? (
      <span lang={languageFor(option.label)} dir={directionFor(option.label)}>
        {t(option.label)}
      </span>
    ) : (
      <BilingualLocaleName
        language={option.value}
        nativeName={option.nativeName}
        englishName={option.englishName}
      />
    );
  const [selectedTheme, setSelectedTheme] = useLocalStorageState<Theme>(
    THEME_KEY,
    getCurrentTheme(ghostUnlocked)
  );

  // Normalize the stored theme: useLocalStorageState returns whatever is in localStorage
  // once THEME_KEY exists, without validating it against THEMES or the Ghost unlock state.
  // A corrupted value, or one set directly (e.g. via devtools), would otherwise reach
  // applyThemeClass() and either throw (unknown theme) or bypass the Ghost unlock.
  const effectiveTheme: Theme =
    THEMES.includes(selectedTheme) && (selectedTheme !== "ghost" || ghostUnlocked)
      ? selectedTheme
      : "default";

  // Migrate legacy theme keys once on mount. Not done inline in the useLocalStorageState
  // initializer above, since that runs during render and migration has localStorage
  // side effects (React may render a component without committing it).
  useEffect(() => {
    migrateLegacyTheme(ghostUnlocked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the normalized value so a corrected theme sticks for later loads.
  useEffect(() => {
    if (effectiveTheme !== selectedTheme) {
      setSelectedTheme(effectiveTheme);
    }
  }, [effectiveTheme, selectedTheme, setSelectedTheme]);

  // Apply theme class on mount and when theme changes
  useEffect(() => {
    applyThemeClass(effectiveTheme);
  }, [effectiveTheme]);

  const handleThemeChange = (theme: Theme) => {
    setTheme(theme, ghostUnlocked);
    setSelectedTheme(theme);
  };

  const {
    data: config,
    isLoading: configLoading,
    error: configError,
  } = useQuery<Config>({
    queryKey: ["/api/config"],
  });

  const { data: igdbSettings } = useQuery<{
    configured: boolean;
    source?: "env" | "database";
    clientId?: string;
  }>({
    queryKey: ["/api/settings/igdb"],
    queryFn: () => apiRequest("GET", "/api/settings/igdb").then((res) => res.json()),
  });
  const { data: rawgSettings } = useQuery<{ configured: boolean; apiKey: string }>({
    queryKey: ["/api/settings/rawg"],
    queryFn: () => apiRequest("GET", "/api/settings/rawg").then((res) => res.json()),
  });

  const {
    data: userSettings,
    isLoading: settingsLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
    // Database migrations run before the server starts accepting requests, so
    // retrying here only delays the actionable error shown below.
    retry: false,
    // The error alert has an explicit retry action; don't retry on remount.
    retryOnMount: false,
  });

  const { data: user } = useQuery<{ id: string; username: string; steamId64?: string }>({
    queryKey: ["/api/auth/me"],
  });

  const {
    data: blacklistEntries,
    isLoading: blacklistLoading,
    isError: blacklistError,
    refetch: refetchBlacklist,
  } = useQuery<(ReleaseBlacklist & { gameTitle: string })[]>({
    queryKey: ["/api/blacklist"],
  });

  const removeBlacklistMutation = useMutation({
    mutationFn: async ({ gameId, id }: { gameId: string; id: string }) => {
      await apiRequest("DELETE", `/api/games/${gameId}/blacklist/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/blacklist"] });
      toast({ description: "Release removed from blacklist" });
    },
    onError: () => {
      toast({
        variant: "destructive",
        description: "Failed to remove from blacklist",
      });
    },
  });

  const blacklistByGame = useMemo(() => {
    const entries = Array.isArray(blacklistEntries) ? blacklistEntries : [];
    return entries.reduce<Record<string, (ReleaseBlacklist & { gameTitle: string })[]>>(
      (acc, entry) => {
        (acc[entry.gameId] ??= []).push(entry);
        return acc;
      },
      {}
    );
  }, [blacklistEntries]);

  // Mobile tab scroller: tracks whether the tab strip has more content to
  // reveal on either side, so we can show a fade hint (tabs overflow on
  // narrow phones and there's no visible scrollbar to signal that).
  const tabsScrollRef = useRef<HTMLDivElement | null>(null);
  const tabsResizeObserverRef = useRef<ResizeObserver | null>(null);
  const [tabsCanScrollLeft, setTabsCanScrollLeft] = useState(false);
  const [tabsCanScrollRight, setTabsCanScrollRight] = useState(false);

  const updateTabsScrollFade = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setTabsCanScrollLeft(el.scrollLeft > 1);
    setTabsCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  // A callback ref (rather than measuring in an effect keyed on a stable
  // callback) so the tab strip is measured whenever it actually mounts —
  // including after the page's loading branch gives way to the real
  // content, which a mount-only effect would otherwise miss entirely.
  const setTabsScrollNode = useCallback(
    (el: HTMLDivElement | null) => {
      tabsScrollRef.current = el;
      updateTabsScrollFade();
    },
    [updateTabsScrollFade]
  );

  // The scroll container itself is pinned to w-full, so a ResizeObserver on
  // it won't fire when only its (overflowing) content grows — e.g. this app
  // ships variable web fonts, and the fallback-font layout can be narrower
  // than the loaded-font layout, widening tab labels after the swap without
  // changing the container's own box. Observe the intrinsic-width inner
  // wrapper instead, whose box does reflect that.
  const setTabsInnerNode = useCallback(
    (el: HTMLDivElement | null) => {
      tabsResizeObserverRef.current?.disconnect();
      tabsResizeObserverRef.current = null;
      if (el && typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(updateTabsScrollFade);
        observer.observe(el);
        tabsResizeObserverRef.current = observer;
      }
      updateTabsScrollFade();
    },
    [updateTabsScrollFade]
  );

  useEffect(() => {
    window.addEventListener("resize", updateTabsScrollFade);
    return () => {
      window.removeEventListener("resize", updateTabsScrollFade);
      tabsResizeObserverRef.current?.disconnect();
    };
  }, [updateTabsScrollFade]);

  // Local state for form
  const [autoSearchEnabled, setAutoSearchEnabled] = useState(true);
  const [linuxAutoSearchPolicy, setLinuxAutoSearchPolicy] = useState<LinuxAutoSearchPolicy>("off");
  const [autoSearchUnreleased, setAutoSearchUnreleased] = useState(false);
  const [upgradePolicy, setUpgradePolicy] = useState<UpgradePolicy>(DEFAULT_UPGRADE_POLICY);
  const [autoDownloadEnabled, setAutoDownloadEnabled] = useState(false);
  const [searchIntervalHours, setSearchIntervalHours] = useState(6);
  const [igdbRateLimitPerSecond, setIgdbRateLimitPerSecond] = useState(3);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [appriseMode, setAppriseMode] = useState<"api" | "cli">("api");
  const [appriseApiUrl, setAppriseApiUrl] = useState("");
  const [appriseKey, setAppriseKey] = useState("");
  const [appriseUrls, setAppriseUrls] = useState("");
  const [appriseUsername, setAppriseUsername] = useState("");
  const [apprisePassword, setApprisePassword] = useState("");
  const appriseLoadedRef = useRef(false);
  const settingsLoadedRef = useRef(false);

  // Local state for Steam form
  const [steamIdInput, setSteamIdInput] = useState("");
  const [steamSyncEnabled, setSteamSyncEnabled] = useState(false);
  const [steamSyncIntervalHours, setSteamSyncIntervalHours] = useState(24);

  // Local state for forms
  const [igdbClientId, setIgdbClientId] = useState("");
  const [igdbClientSecret, setIgdbClientSecret] = useState("");
  const [rawgApiKey, setRawgApiKey] = useState("");
  const [showClientSecret, setShowClientSecret] = useState(false);
  const [downloadRules, setDownloadRules] = useState<DownloadRules | null>(null);
  const [preferredReleaseGroups, setPreferredReleaseGroups] = useState<string[]>([]);
  const [filterByPreferredGroups, setFilterByPreferredGroups] = useState(false);
  const [releaseNameBlacklist, setReleaseNameBlacklist] = useState<string[]>([]);
  const [preferredPlatform, setPreferredPlatform] = useState<string>("");
  const [xrelSceneReleases, setXrelSceneReleases] = useState(true);
  const [xrelP2pReleases, setXrelP2pReleases] = useState(false);
  const [hideAdultContent, setHideAdultContent] = useState(true);
  const [hideAgeRestrictedContent, setHideAgeRestrictedContent] = useState(true);
  const [hideShelvedByDefault, setHideShelvedByDefault] = useState(true);
  const [hideOwnedInHasResults, setHideOwnedInHasResults] = useState(true);
  const [telemetryEnabled, setTelemetryEnabled] = useState(false);
  const [xrelApiBase, setXrelApiBase] = useState("");
  const [nexusApiKey, setNexusApiKey] = useState("");
  const [showNexusApiKey, setShowNexusApiKey] = useState(false);
  const [typesafeApiUrl, setTypesafeApiUrl] = useState("");
  const [typesafeApiKey, setTypesafeApiKey] = useState("");
  const [typesafeModel, setTypesafeModel] = useState("");
  const [showTypesafeApiKey, setShowTypesafeApiKey] = useState(false);

  // Sync with fetched settings. Guarded by settingsLoadedRef so a background
  // refetch (e.g. after saving one section) doesn't clobber unsaved edits the
  // user has made in another section of this form.
  useEffect(() => {
    if (userSettings && !settingsLoadedRef.current) {
      setAutoSearchEnabled(userSettings.autoSearchEnabled);
      setLinuxAutoSearchPolicy(
        isLinuxAutoSearchPolicy(userSettings.linuxAutoSearchPolicy)
          ? userSettings.linuxAutoSearchPolicy
          : "off"
      );
      setAutoSearchUnreleased(userSettings.autoSearchUnreleased ?? false);
      setUpgradePolicy(resolveUpgradePolicy(undefined, userSettings.upgradePolicy));
      setAutoDownloadEnabled(userSettings.autoDownloadEnabled);
      setSearchIntervalHours(userSettings.searchIntervalHours);
      const rateLimit = userSettings.igdbRateLimitPerSecond;
      setIgdbRateLimitPerSecond(
        Number.isInteger(rateLimit) ? Math.min(4, Math.max(1, rateLimit)) : 3
      );
      if (userSettings.notificationPreferences) {
        try {
          const savedPreferences = JSON.parse(userSettings.notificationPreferences);
          setNotifPrefs({
            ...DEFAULT_NOTIFICATION_PREFERENCES,
            ...savedPreferences,
            language: normalizeNotificationLanguage(savedPreferences?.language),
          });
        } catch {
          setNotifPrefs(DEFAULT_NOTIFICATION_PREFERENCES);
          toast({
            title: "Notification preferences could not be loaded, reset to defaults",
            variant: "destructive",
          });
        }
      }

      // Parse download rules from JSON string
      if (userSettings.downloadRules) {
        try {
          const parsed = JSON.parse(userSettings.downloadRules);
          const validated = downloadRulesSchema.parse(parsed);
          setDownloadRules(validated);
        } catch (error) {
          console.warn("Failed to parse download rules", error);
          setDownloadRules(null);
        }
      } else {
        setDownloadRules(null);
      }
      setPreferredReleaseGroups(parseJsonStringArray(userSettings.preferredReleaseGroups));
      setFilterByPreferredGroups(userSettings.filterByPreferredGroups ?? false);
      setReleaseNameBlacklist(parseJsonStringArray(userSettings.releaseNameBlacklist));
      setPreferredPlatform(userSettings.preferredPlatform ?? "");
      setXrelSceneReleases(userSettings.xrelSceneReleases ?? true);
      setXrelP2pReleases(userSettings.xrelP2pReleases ?? false);
      setSteamSyncEnabled(userSettings.steamSyncEnabled ?? false);
      setSteamSyncIntervalHours(userSettings.steamSyncIntervalHours ?? 24);
      setHideAdultContent(userSettings.hideAdultContent ?? true);
      setHideAgeRestrictedContent(userSettings.hideAgeRestrictedContent ?? true);
      setHideShelvedByDefault(userSettings.hideShelvedByDefault ?? true);
      setHideOwnedInHasResults(userSettings.hideOwnedInHasResults ?? true);
      setTelemetryEnabled(userSettings.telemetryEnabled ?? false);
      settingsLoadedRef.current = true;
    }
    if (config?.xrel?.apiBase !== undefined) {
      setXrelApiBase(config.xrel.apiBase);
    }

    if (igdbSettings?.clientId) {
      setIgdbClientId(igdbSettings.clientId);
    }
    if (igdbSettings?.configured) {
      setIgdbClientSecret("");
    }
    if (user?.steamId64) {
      setSteamIdInput(user.steamId64);
    }
  }, [userSettings, config, igdbSettings, user, toast]);

  // SSL Settings State
  const [sslEnabled, setSslEnabled] = useState(false);
  const [sslPort, setSslPort] = useState(9898);
  const [sslCertPath, setSslCertPath] = useState("");
  const [sslKeyPath, setSslKeyPath] = useState("");
  const [sslRedirectHttp, setSslRedirectHttp] = useState(false);

  const { data: sslSettings } = useQuery({
    queryKey: ["/api/settings/ssl"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/settings/ssl");
      return res.json();
    },
  });

  const {
    data: downloaderDebugLogging,
    isLoading: isDownloaderDebugLoggingLoading,
    isError: isDownloaderDebugLoggingError,
  } = useQuery<DownloaderDebugLoggingResponse>({
    queryKey: ["/api/downloaders/debug-logging"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/downloaders/debug-logging");
      return downloaderDebugLoggingResponseSchema.parse(await res.json());
    },
  });

  const updateDownloaderDebugLoggingMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const res = await apiRequest("PUT", "/api/downloaders/debug-logging", { enabled });
      return downloaderDebugLoggingResponseSchema.parse(await res.json());
    },
    onSuccess: (data: DownloaderDebugLoggingResponse) => {
      queryClient.setQueryData(["/api/downloaders/debug-logging"], data);
      toast({
        title: data.enabled
          ? "Downloader debug logging enabled"
          : "Downloader debug logging disabled",
        description: data.enabled
          ? "Full downloader responses will now be written to the log at debug level."
          : undefined,
      });
    },
    onError: () => {
      toast({
        title: "Failed to update downloader debug logging",
        variant: "destructive",
      });
    },
  });

  const { data: appriseSettings } = useQuery<{
    configured: boolean;
    mode: "api" | "cli";
    apiUrl: string | null;
    key: string | null;
    urls: string | null;
    username?: string;
    password?: string;
  }>({
    queryKey: ["/api/settings/apprise"],
    queryFn: () => apiRequest("GET", "/api/settings/apprise").then((r) => r.json()),
  });

  useEffect(() => {
    if (appriseSettings && !appriseLoadedRef.current) {
      if (appriseSettings.mode) setAppriseMode(appriseSettings.mode);
      if (appriseSettings.apiUrl !== undefined) setAppriseApiUrl(appriseSettings.apiUrl ?? "");
      if (appriseSettings.key !== undefined) setAppriseKey(appriseSettings.key ?? "");
      if (appriseSettings.urls !== undefined) setAppriseUrls(appriseSettings.urls ?? "");
      setAppriseUsername(appriseSettings.username ?? "");
      setApprisePassword(appriseSettings.password ?? "");
      appriseLoadedRef.current = true;
    }
  }, [appriseSettings]);

  const { data: nexusmodsSettings } = useQuery<{
    configured: boolean;
    source?: "env" | "database";
  }>({
    queryKey: ["/api/settings/nexusmods"],
    queryFn: () => apiRequest("GET", "/api/settings/nexusmods").then((r) => r.json()),
  });

  const updateAppriseMutation = useMutation({
    mutationFn: async (data: {
      mode: "api" | "cli";
      apiUrl?: string;
      key?: string;
      urls?: string;
      username?: string;
      password?: string;
    }) => {
      const res = await apiRequest("POST", "/api/settings/apprise", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/apprise"] });
      toast({ title: "Apprise settings saved" });
    },
    onError: () => {
      toast({
        title: "Failed to save Apprise settings",
        variant: "destructive",
      });
    },
  });

  const appriseSaveDisabled =
    updateAppriseMutation.isPending ||
    (appriseMode === "api"
      ? !appriseApiUrl.trim() || (!appriseKey.trim() && !appriseUrls.trim())
      : !appriseUrls.trim());

  const testAppriseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/settings/apprise/test");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Test notification sent successfully" });
    },
    onError: (err: Error) => {
      toast({
        title: "Apprise test failed",
        description: <ApiErrorDescription error={err} fallbackSource="Unknown error" />,
        variant: "destructive",
      });
    },
  });

  const saveNotificationPreferences = (updated: NotificationPreferences) => {
    setNotifPrefs(updated);
    if (notifPrefSaveTimeoutRef.current) clearTimeout(notifPrefSaveTimeoutRef.current);
    notifPrefSaveTimeoutRef.current = setTimeout(() => {
      updateSettingsMutation.mutate({
        updates: { notificationPreferences: JSON.stringify(updated) },
        successMessage: "",
      });
    }, 500);
  };

  const handleNotifPrefChange = (
    key: NotificationEvent,
    channel: "inApp" | "apprise" | "includeShelved" | "includeCompleted",
    checked: boolean
  ) =>
    saveNotificationPreferences({
      ...notifPrefs,
      [key]: { ...notifPrefs[key], [channel]: checked },
    });

  const updateNexusMutation = useMutation({
    mutationFn: async (apiKey: string) => {
      const res = await apiRequest("POST", "/api/settings/nexusmods", { apiKey });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/nexusmods"] });
      setNexusApiKey("");
      toast({ title: "Nexus Mods API key saved" });
    },
    onError: () => {
      toast({
        title: "Failed to save Nexus Mods API key",
        variant: "destructive",
      });
    },
  });

  const handleSaveNexus = () => {
    if (!nexusApiKey.trim()) return;
    updateNexusMutation.mutate(nexusApiKey.trim());
  };

  const { data: typesafeSettings } = useQuery<{
    configured: boolean;
    apiUrl?: string;
    model?: string;
  }>({
    queryKey: ["/api/settings/typesafe"],
    queryFn: () => apiRequest("GET", "/api/settings/typesafe").then((r) => r.json()),
  });

  const updateTypesafeMutation = useMutation({
    mutationFn: async (data: { apiUrl: string; apiKey?: string; model: string }) => {
      const res = await apiRequest("POST", "/api/settings/typesafe", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/typesafe"] });
      setTypesafeApiKey("");
      toast({ title: "TypeSafe settings saved" });
    },
    onError: () => {
      toast({
        title: "Failed to save TypeSafe settings",
        variant: "destructive",
      });
    },
  });

  const clearTypesafeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/settings/typesafe");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/typesafe"] });
      setTypesafeApiUrl("");
      setTypesafeApiKey("");
      setTypesafeModel("");
      toast({ title: "TypeSafe integration disabled" });
    },
    onError: () => {
      toast({
        title: "Failed to disable TypeSafe integration",
        variant: "destructive",
      });
    },
  });

  const handleSaveTypesafe = () => {
    const trimmedKey = typesafeApiKey.trim();
    // A key is only required the first time; once configured, saving with the field left
    // blank reuses the stored key (e.g. to change just the URL or model).
    if (!trimmedKey && !typesafeSettings?.configured) return;
    updateTypesafeMutation.mutate({
      apiUrl: typesafeApiUrl.trim(),
      ...(trimmedKey ? { apiKey: trimmedKey } : {}),
      model: typesafeModel.trim(),
    });
  };

  useEffect(() => {
    if (typesafeSettings?.apiUrl) {
      setTypesafeApiUrl(typesafeSettings.apiUrl);
    }
    if (typesafeSettings?.model) {
      setTypesafeModel(typesafeSettings.model);
    }
  }, [typesafeSettings?.apiUrl, typesafeSettings?.model]);

  const [certInfo, setCertInfo] = useState<CertInfo | null>(null); // State for cert info
  const [isCertBrowserOpen, setIsCertBrowserOpen] = useState(false);
  const [isKeyBrowserOpen, setIsKeyBrowserOpen] = useState(false);

  useEffect(() => {
    if (sslSettings) {
      setSslEnabled(sslSettings.enabled);
      setSslPort(sslSettings.port);
      setSslCertPath(sslSettings.certPath || "");
      setSslKeyPath(sslSettings.keyPath || "");
      setSslRedirectHttp(sslSettings.redirectHttp);
      setCertInfo(sslSettings.certInfo);
    }
  }, [sslSettings]);

  const [selectedCert, setSelectedCert] = useState<File | null>(null);
  const [selectedKey, setSelectedKey] = useState<File | null>(null);
  const certInputRef = useRef<HTMLInputElement>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const notifPrefSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const uploadCertMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCert || !selectedKey)
        throw new ServiceMessageError("service.both_certificate_files_required", {});

      const formData = new FormData();
      formData.append("cert", selectedCert);
      formData.append("key", selectedKey);

      const res = await apiFetch("/api/settings/ssl/upload", {
        method: "POST",
        body: formData,
      });
      await throwIfResNotOk(res);

      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Certificate Uploaded",
        description: <InterfaceText source="server.certificate_uploaded_successfully_f22f1f8d" />,
      });
      setSslCertPath(data.certPath);
      setSslKeyPath(data.keyPath);
      setSelectedCert(null);
      setSelectedKey(null);
      // Reset file inputs
      if (certInputRef.current) certInputRef.current.value = "";
      if (keyInputRef.current) keyInputRef.current.value = "";
    },
    onError: (error: Error) => {
      toast({
        title: "Upload Failed",
        description: (
          <ApiErrorDescription error={error} fallbackSource="interface.unknown_error_ce512b43" />
        ),
        variant: "destructive",
      });
    },
  });

  const updateSslMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", "/api/settings/ssl", {
        enabled: sslEnabled,
        port: sslPort,
        certPath: sslCertPath,
        keyPath: sslKeyPath,
        redirectHttp: sslRedirectHttp,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "SSL Settings Saved",
        description: (
          <InterfaceText source="server.ssl_settings_updated_restart_required_32a8482f" />
        ),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/ssl"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Save Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const generateCertMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/settings/ssl/generate");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Certificate Generated",
        description: <InterfaceText source="server.certificate_generated_50a9f3d1" />,
      });
      setSslCertPath(data.certPath);
      setSslKeyPath(data.keyPath);
    },
    onError: (error: Error) => {
      toast({
        title: "Generation Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const handleSaveSsl = () => {
    updateSslMutation.mutate();
  };

  const updateSettingsMutation = useMutation({
    mutationFn: async ({
      updates,
      successMessage,
    }: {
      updates: Partial<UserSettings>;
      successMessage: string;
    }) => {
      const res = await apiRequest("PATCH", "/api/settings", updates);

      // Check if response is HTML (which means the route wasn't found and Vite served index.html)
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("text/html")) {
        throw new ServiceMessageError("service.api_route_missing_restart", {});
      }

      return { data: await res.json(), successMessage };
    },
    onSuccess: (data) => {
      toast({
        title: "Settings Updated",
        description: (language) => translateInterfaceLabel(data.successMessage, language),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
    },
    onError: (error: Error) => {
      console.error("Settings update error:", error);

      const description =
        error instanceof SyntaxError ? (
          <InterfaceText source="interface.server_response_invalid_please_res_4762a781" />
        ) : (
          <ApiErrorDescription error={error} fallbackSource="interface.unknown_error_ce512b43" />
        );

      toast({
        title: "Update Failed",
        description,
        variant: "destructive",
      });
    },
  });

  const updateAdvancedSettingsMutation = useMutation({
    mutationFn: async ({
      updates,
      successMessage,
    }: {
      updates: Partial<UserSettings>;
      successMessage: string;
    }) => {
      const res = await apiRequest("PATCH", "/api/settings", updates);

      // Check if response is HTML (which means the route wasn't found and Vite served index.html)
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("text/html")) {
        throw new ServiceMessageError("service.api_route_missing_restart", {});
      }

      return { data: await res.json(), successMessage };
    },
    onSuccess: (data) => {
      // Empty successMessage means the caller (the unified IGDB save button) shows its own
      // combined toast instead, describing exactly which parts were actually saved.
      if (data.successMessage) {
        toast({
          title: "Settings Updated",
          description: (language) => translateInterfaceLabel(data.successMessage, language),
        });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
    },
    onError: (error: Error) => {
      console.error("Settings update error:", error);

      const description =
        error instanceof SyntaxError ? (
          <InterfaceText source="interface.server_response_invalid_please_res_4762a781" />
        ) : (
          <ApiErrorDescription error={error} fallbackSource="interface.unknown_error_ce512b43" />
        );

      toast({
        title: "Update Failed",
        description,
        variant: "destructive",
      });
    },
  });

  const updateIgdbMutation = useMutation({
    mutationFn: async () => {
      const payload: { clientId: string; clientSecret?: string } = {
        clientId: igdbClientId,
      };
      if (igdbClientSecret) {
        payload.clientSecret = igdbClientSecret;
      }
      const res = await apiRequest("POST", "/api/settings/igdb", payload);
      return res.json();
    },
    onSuccess: () => {
      // The unified IGDB save button (handleSaveIgdb) shows its own combined toast describing
      // exactly which parts were saved, instead of this mutation announcing on its own.
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/igdb"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const saveRawg = async () => {
    try {
      await apiRequest("POST", "/api/settings/rawg", {
        apiKey: rawgApiKey || (rawgSettings?.configured ? "********" : ""),
      });
      setRawgApiKey("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/settings/rawg"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/config"] }),
      ]);
      toast({ title: "RAWG settings saved" });
    } catch (error) {
      toast({
        title: "Could not save RAWG settings",
        description: error instanceof Error ? <ApiErrorDescription error={error} /> : undefined,
        variant: "destructive",
      });
    }
  };
  const testRawg = async () => {
    try {
      const response = await apiRequest("POST", "/api/settings/rawg/test", {
        apiKey: rawgApiKey || (rawgSettings?.configured ? "********" : ""),
      });
      const result = await response.json();
      toast({
        title: result.message ? (
          <ServiceMessageText message={result.message} metadata={result} />
        ) : (
          <InterfaceText source="interface.rawg_api_key_is_valid_5d4211bd" />
        ),
      });
    } catch (error) {
      toast({
        title: "RAWG connection failed",
        description:
          error instanceof Error ? (
            <ApiErrorDescription error={error} fallbackSource="Unknown error" />
          ) : undefined,
        variant: "destructive",
      });
    }
  };
  const removeRawg = async () => {
    try {
      await apiRequest("DELETE", "/api/settings/rawg");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/settings/rawg"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/config"] }),
      ]);
      toast({ title: "RAWG provider removed" });
    } catch (error) {
      toast({
        title: "Could not remove RAWG settings",
        description: error instanceof Error ? <ApiErrorDescription error={error} /> : undefined,
        variant: "destructive",
      });
    }
  };

  const [overwriteExistingMetadata, setOverwriteExistingMetadata] = useState(false);
  const refreshMetadataMutation = useMutation({
    mutationFn: async () => {
      const url = overwriteExistingMetadata
        ? "/api/games/refresh-metadata?overwrite=true"
        : "/api/games/refresh-metadata";
      const res = await apiRequest("POST", url);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Metadata Refresh",
        description: (
          <InterfaceText
            source="server.metadata_refresh_complete_updated_updated_failed_ebc6ce52"
            values={{ updated: data.updatedCount, failed: data.errorCount }}
          />
        ),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Metadata Refresh Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const [libraryHealthResult, setLibraryHealthResult] = useState<{
    drifted: Array<{ id: string; title: string; libraryPath: string }>;
    orphaned: Array<{ path: string }>;
  } | null>(null);

  const libraryHealthMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/games/library-health-check");
      return res.json();
    },
    onSuccess: (data) => {
      setLibraryHealthResult({ drifted: data.drifted, orphaned: data.orphaned });
      toast({
        title: "Library Health Check",
        description: (language) =>
          data.drifted.length === 0 && data.orphaned.length === 0
            ? translateInterfaceLabel("interface.library_is_in_sync_28c7d95c", language)
            : formatInterfaceMessage(
                "interface.length_drifted_length2_orphaned_0fc153d0",
                {
                  length: String(data.drifted.length ?? ""),
                  length2: String(data.orphaned.length ?? ""),
                },
                language
              ),
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Library Health Check Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const isLoading = configLoading || (settingsLoading && !settingsError);
  const error = configError;

  const handleSaveAutoSearch = () => {
    updateSettingsMutation.mutate({
      updates: {
        autoSearchEnabled,
        autoSearchUnreleased,
        upgradePolicy,
        autoDownloadEnabled,
        searchIntervalHours,
        preferredPlatform: preferredPlatform || null,
        linuxAutoSearchPolicy,
      },
      successMessage: "Your auto-search preferences have been saved.",
    });
  };

  const handleSaveContentFilter = () => {
    updateSettingsMutation.mutate({
      updates: {
        hideAdultContent,
        hideAgeRestrictedContent,
      },
      successMessage: "Content filtering preferences have been saved.",
    });
  };

  const handleSaveLibraryFilters = () => {
    updateSettingsMutation.mutate({
      updates: {
        hideShelvedByDefault,
        hideOwnedInHasResults,
      },
      successMessage: "Your library filtering defaults have been saved.",
    });
  };

  const handleSaveTelemetry = () => {
    updateSettingsMutation.mutate({
      updates: { telemetryEnabled },
      successMessage: telemetryEnabled
        ? "Telemetry enabled. Detected errors will be reported automatically."
        : "Telemetry disabled.",
    });
  };

  const saveXrelMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", "/api/settings/xrel", {
        apiBase: xrelApiBase.trim() || undefined,
        xrelSceneReleases,
        xrelP2pReleases,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Settings Updated",
        description: "xREL.to options have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const handleSaveXrel = () => {
    saveXrelMutation.mutate();
  };

  // Single save button covers both the credentials fields and the rate limit below them. Both
  // parts only run when they actually changed (comparing against the last-loaded values), and
  // the summary toast below is built from what actually got saved -- rather than each mutation
  // firing its own fixed-text toast, which would show a stale/misleading combination now that
  // one click can trigger either, both, or neither.
  const handleSaveIgdb = async () => {
    // Omitting the secret and keeping the existing one is only safe when that existing secret
    // actually lives in the DB (source === "database"): the server pairs a DB clientId with a
    // DB secret, so if the current credentials are env-sourced there's no DB secret to pair a
    // new clientId with, and a clientId-only update would silently do nothing.
    const hasDbSecretToPairWith = igdbSettings?.source === "database";
    const originalClientId = igdbSettings?.clientId ?? "";
    const trimmedClientId = igdbClientId.trim();
    const trimmedClientSecret = igdbClientSecret.trim();
    const bothCredentialsProvided = !!(trimmedClientId && trimmedClientSecret);
    const hasCredentialChange = trimmedClientId !== originalClientId || !!trimmedClientSecret;
    const shouldSaveCredentials =
      bothCredentialsProvided || (hasDbSecretToPairWith && hasCredentialChange);
    // Only an actual attempted change that can't be saved counts as "incomplete" -- an
    // env-sourced clientId sitting unchanged in the field (prefilled on load) must not block
    // an unrelated rate-limit-only save.
    const attemptingIncompleteCredentials = hasCredentialChange && !shouldSaveCredentials;

    if (attemptingIncompleteCredentials) {
      toast({
        title: "Missing Credentials",
        description: "Please provide both Client ID and Client Secret.",
        variant: "destructive",
      });
      return;
    }

    const originalRateLimit = userSettings?.igdbRateLimitPerSecond ?? 3;
    const shouldSaveRateLimit = igdbRateLimitPerSecond !== originalRateLimit;

    if (!shouldSaveCredentials && !shouldSaveRateLimit) {
      return;
    }

    const results = await Promise.allSettled([
      shouldSaveCredentials ? updateIgdbMutation.mutateAsync() : Promise.resolve(undefined),
      shouldSaveRateLimit
        ? updateAdvancedSettingsMutation.mutateAsync({
            updates: { igdbRateLimitPerSecond },
            successMessage: "",
          })
        : Promise.resolve(undefined),
    ]);

    const credentialsSaved = shouldSaveCredentials && results[0].status === "fulfilled";
    const rateLimitSaved = shouldSaveRateLimit && results[1].status === "fulfilled";

    // A failed part already showed its own error toast via the mutation's onError; only
    // announce what actually succeeded, and stay silent if everything attempted failed.
    let description: string | null = null;
    if (credentialsSaved && rateLimitSaved) {
      description = "Your IGDB credentials and rate limit have been saved.";
    } else if (credentialsSaved) {
      description = "Your IGDB credentials have been saved.";
    } else if (rateLimitSaved) {
      description = "Your IGDB rate limit has been saved.";
    }

    if (description) {
      toast({ title: "IGDB Settings Updated", description });
    }
  };

  const updateSteamIdMutation = useMutation({
    mutationFn: async (steamId: string) => {
      const res = await apiRequest("PATCH", "/api/user/steam-id", { steamId });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Steam ID Updated",
        description: "Your Steam ID has been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const handleSaveSteamId = () => {
    if (!steamIdInput) return;
    updateSteamIdMutation.mutate(steamIdInput);
  };

  const handleSaveSteamSync = () => {
    updateSettingsMutation.mutate({
      updates: {
        steamSyncEnabled,
        steamSyncIntervalHours,
      },
      successMessage: "Your Steam Wishlist auto-sync preferences have been saved.",
    });
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center space-x-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>
            <InterfaceText source={"interface.loading_configuration_2e73472d"} />
          </span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <InterfaceText source={"interface.error_loading_configuration_c678e56f"} />
            </CardTitle>
            <CardDescription>
              <InterfaceText source={"interface.failed_to_load_configuration_pleas_232207fc"} />
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const contentFilteringCard = (
    <SettingsFilterCard
      icon={EyeOff}
      title="Content Filtering"
      data-i18n-title={"interface.content_filtering_9b867948"}
      description="Control which games appear in your library and discovery results"
      onSave={handleSaveContentFilter}
      savePending={updateSettingsMutation.isPending}
      saveIcon={EyeOff}
      saveLabel="Save Content Filtering"
    >
      <SettingsToggleRow
        id="hide-adult-content"
        label="Hide erotic content"
        description="Hide games flagged with an explicit/erotic theme from your library, search, and discovery pages"
        checked={hideAdultContent}
        onCheckedChange={setHideAdultContent}
      />
      <SettingsToggleRow
        id="hide-age-restricted-content"
        label="Hide age-restricted content"
        description="Hide games rated ESRB Adults Only (AO) or PEGI 18 from your library, search, and discovery pages"
        checked={hideAgeRestrictedContent}
        onCheckedChange={setHideAgeRestrictedContent}
      />
    </SettingsFilterCard>
  );

  const libraryFilterRows = [
    {
      id: "hide-shelved-by-default",
      label: "Hide shelved games by default",
      description:
        "Keep shelved games out of the library view unless you filter by the Shelved status",
      checked: hideShelvedByDefault,
      onCheckedChange: setHideShelvedByDefault,
    },
    {
      id: "hide-owned-in-has-results",
      label: "Hide owned games in “Has Results” filter",
      description: "When the Has Results filter is active, skip games you already own",
      checked: hideOwnedInHasResults,
      onCheckedChange: setHideOwnedInHasResults,
    },
  ];

  const libraryFilteringCard = (
    <SettingsFilterCard
      icon={Filter}
      title="Library Filtering"
      data-i18n-title={"interface.library_filtering_b74ceb7e"}
      description="Choose which games are hidden by default in your library"
      onSave={handleSaveLibraryFilters}
      savePending={updateSettingsMutation.isPending}
      saveIcon={Archive}
      saveLabel="Save Library Filtering"
    >
      {libraryFilterRows.map((row) => (
        <SettingsToggleRow key={row.id} {...row} />
      ))}
    </SettingsFilterCard>
  );

  return (
    <div className="h-full overflow-auto p-4 pb-20 sm:p-6 md:pb-6">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1
            className="text-2xl font-bold tracking-tight"
            lang={languageFor(currentSettingsPage?.title ?? "navigation.settings")}
            dir={directionFor(currentSettingsPage?.title ?? "navigation.settings")}
          >
            {currentSettingsPage ? (
              <InterfaceText source={currentSettingsPage.title} />
            ) : (
              t("navigation.settings")
            )}
          </h1>
          <Button variant="outline" size="sm" onClick={() => navigate(routePaths.setupWizard)}>
            <InterfaceText source={"interface.run_the_setup_wizard_e204e887"} />
          </Button>
        </div>
        <p className="text-muted-foreground text-sm mt-0.5">
          <span
            lang={languageFor("interface.configure_your_preferences_and_sys_639f0da3")}
            dir={directionFor("interface.configure_your_preferences_and_sys_639f0da3")}
          >
            {t("interface.configure_your_preferences_and_sys_639f0da3")}
          </span>
        </p>
      </div>

      <div className="w-full space-y-6">
        {/* Settings load failure guidance */}
        {settingsError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              <InterfaceText source={"interface.settings_unavailable_cd654772"} />
            </AlertTitle>
            <AlertDescription>
              <InterfaceText source={"interface.questarrng_applies_database_migrat_ca44c223"} />{" "}
              <code className="px-1 py-0.5 bg-muted rounded">
                <InterfaceText source={"interface.npm_run_db_migrate_a20eced0"} />
              </code>{" "}
              <InterfaceText source={"interface.from_the_project_directory_if_this_9f52b7e7"} />
              <div className="mt-3">
                <Button variant="outline" size="sm" onClick={() => void refetchSettings()}>
                  <InterfaceText source={"interface.try_again_213e90fa"} />
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <Tabs
          value={selectedSettingsTab}
          onValueChange={(value) => {
            if (value === "platforms") {
              setPlatformTabActive(true);
              navigate(`${settingsPagePath("general")}?tab=platforms`);
              return;
            }
            setPlatformTabActive(false);
            const page =
              SETTINGS_PAGES.find((item) => item.id === value) ??
              SETTINGS_PAGES.find((item) => item.id === "appearance");
            if (page) navigate(settingsPagePath(page.slug));
          }}
          className="w-full"
        >
          <div className="relative mb-4 sm:mb-8">
            <TabsList
              ref={setTabsScrollNode}
              onScroll={updateTabsScrollFade}
              className="mb-0 flex w-full flex-nowrap justify-start overflow-x-auto motion-safe:scroll-smooth motion-reduce:scroll-auto"
            >
              <div ref={setTabsInnerNode} className="flex w-max flex-nowrap [&>*]:shrink-0">
                <TabsTrigger
                  value="appearance"
                  lang={languageFor("interface.appearance_31018b9f")}
                  dir={directionFor("interface.appearance_31018b9f")}
                >
                  {t("interface.appearance_31018b9f")}
                </TabsTrigger>
                {(
                  [
                    ["discovery", "Discovery & Downloads"],
                    ["notifications", "Notifications"],
                    ["platforms", "Platforms"],
                    ["integrations", "Integrations"],
                    ["import", "Import"],
                    ["account-security", "Account & Security"],
                    ["system", "System"],
                  ] as const
                ).map(([value, label]) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    lang={languageFor(label)}
                    dir={directionFor(label)}
                  >
                    {t(label)}
                  </TabsTrigger>
                ))}
              </div>
            </TabsList>
            {/* Edge fades hint that the tab strip scrolls further, since it has
                no visible scrollbar on touch devices. */}
            {tabsCanScrollLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 start-0 w-6 rounded-s-md bg-gradient-to-r from-muted to-transparent"
              />
            )}
            {tabsCanScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 end-0 w-6 rounded-e-md bg-gradient-to-l from-muted to-transparent"
              />
            )}
          </div>

          <TabsContent value="appearance" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Monitor className="h-5 w-5 text-muted-foreground" />
                  <CardTitle
                    className="text-lg"
                    lang={languageFor("interface.theme_4eaf7c92")}
                    dir={directionFor("interface.theme_4eaf7c92")}
                  >
                    {t("interface.theme_4eaf7c92")}
                  </CardTitle>
                </div>
                <CardDescription
                  lang={languageFor("interface.select_the_visual_theme_for_questa_42c0b096")}
                  dir={directionFor("interface.select_the_visual_theme_for_questa_42c0b096")}
                >
                  {t("interface.select_the_visual_theme_for_questa_42c0b096")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="theme-select" className="text-sm font-medium">
                      <span
                        lang={languageFor("interface.select_theme_9ef7e3d8")}
                        dir={directionFor("interface.select_theme_9ef7e3d8")}
                      >
                        {t("interface.select_theme_9ef7e3d8")}
                      </span>
                    </Label>
                    <Select
                      value={effectiveTheme}
                      onValueChange={(value) => handleThemeChange(value as Theme)}
                    >
                      <SelectTrigger id="theme-select" className="w-full sm:w-64">
                        <SelectValue
                          placeholder={t("interface.select_a_theme_96ebfc5f")}
                          data-i18n-placeholder={t("interface.select_a_theme_96ebfc5f")}
                        >
                          <span
                            lang={languageFor(THEME_CONFIGS[effectiveTheme].name)}
                            dir={directionFor(THEME_CONFIGS[effectiveTheme].name)}
                          >
                            {t(THEME_CONFIGS[effectiveTheme].name)}
                          </span>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {THEMES.map((theme) => {
                          const config = THEME_CONFIGS[theme];
                          // Only show Ghost if unlocked
                          if (theme === "ghost" && !ghostUnlocked) return null;
                          return (
                            <SelectItem key={theme} value={theme}>
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  <span
                                    lang={languageFor(config.name)}
                                    dir={directionFor(config.name)}
                                  >
                                    {t(config.name)}
                                  </span>
                                </span>
                                <span
                                  className="text-xs text-muted-foreground"
                                  lang={languageFor(config.description)}
                                  dir={directionFor(config.description)}
                                >
                                  {t(config.description)}
                                </span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    <p
                      className="text-xs text-muted-foreground"
                      lang={languageFor("interface.purely_cosmetic_changes_the_visual_963dcc6c")}
                      dir={directionFor("interface.purely_cosmetic_changes_the_visual_963dcc6c")}
                    >
                      {t("interface.purely_cosmetic_changes_the_visual_963dcc6c")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <TagsSettings />

            <Card>
              <CardHeader>
                <CardTitle
                  className="text-lg"
                  lang={languageFor("interface.interface_language_66eac25a")}
                  dir={directionFor("interface.interface_language_66eac25a")}
                >
                  {t("interface.interface_language_66eac25a")}
                </CardTitle>
                <CardDescription>
                  <span
                    lang={languageFor("interface.choose_the_language_used_for_the_i_9e8c84a3")}
                    dir={directionFor("interface.choose_the_language_used_for_the_i_9e8c84a3")}
                  >
                    {t("interface.choose_the_language_used_for_the_i_9e8c84a3")}
                  </span>{" "}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Label
                  htmlFor="interface-language"
                  lang={languageFor("interface.select_a_language_9e9b2e24")}
                  dir={directionFor("interface.select_a_language_9e9b2e24")}
                >
                  {t("interface.select_a_language_9e9b2e24")}
                </Label>
                <InterfaceLanguageSelect
                  id="interface-language"
                  value={language}
                  onValueChange={setLanguage}
                  className="w-full sm:w-80"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle
                  className="text-lg"
                  lang={languageFor("interface.regional_format_8050949b")}
                  dir={directionFor("interface.regional_format_8050949b")}
                >
                  {t("interface.regional_format_8050949b")}
                </CardTitle>
                <CardDescription>
                  <span
                    lang={languageFor("interface.choose_how_dates_times_and_numbers_54ff187b")}
                    dir={directionFor("interface.choose_how_dates_times_and_numbers_54ff187b")}
                  >
                    {t("interface.choose_how_dates_times_and_numbers_54ff187b")}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Label
                  htmlFor="regional-format"
                  lang={languageFor("interface.date_time_and_number_format_d853f2cd")}
                  dir={directionFor("interface.date_time_and_number_format_d853f2cd")}
                >
                  {t("interface.date_time_and_number_format_d853f2cd")}
                </Label>
                <Select value={regionalFormat} onValueChange={setRegionalPreference}>
                  <SelectTrigger id="regional-format" className="w-full sm:w-80">
                    <SelectValue
                      placeholder={t("interface.use_browser_settings_3ed7f671")}
                      data-i18n-placeholder={t("interface.use_browser_settings_3ed7f671")}
                    >
                      {selectedRegionalFormatOption
                        ? renderRegionalFormatLabel(selectedRegionalFormatOption)
                        : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {REGIONAL_FORMAT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {renderRegionalFormatLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {contentFilteringCard}

            {libraryFilteringCard}
          </TabsContent>

          <TabsContent value="platforms" className="space-y-6">
            <PlatformsSettings />
          </TabsContent>

          <TabsContent value="discovery" className="space-y-6">
            {/* Auto-Search Settings */}
            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Search className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.auto_search_download_c4876675"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.automatically_search_for_and_downl_99b054ff"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  {/* Auto Search Toggle */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-search" className="text-sm font-medium">
                        <InterfaceText source={"interface.enable_auto_search_f8dd27e4"} />
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.periodically_search_indexers_for_w_e1414b87"}
                        />
                      </p>
                    </div>
                    <Switch
                      id="auto-search"
                      checked={autoSearchEnabled}
                      onCheckedChange={setAutoSearchEnabled}
                    />
                  </div>

                  {/* Search Interval */}
                  {autoSearchEnabled && (
                    <div className="space-y-2 ps-4 border-s-2">
                      <Label htmlFor="search-interval" className="text-sm font-medium">
                        <InterfaceText source={"interface.search_interval_hours_f861e0a8"} />
                      </Label>
                      <Input
                        id="search-interval"
                        type="number"
                        min="1"
                        max="168"
                        value={searchIntervalHours}
                        onChange={(e) =>
                          setSearchIntervalHours(Number.parseInt(e.target.value) || 6)
                        }
                        className="w-32"
                      />
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.how_often_to_search_for_new_releas_c8e6b9e4"}
                        />
                      </p>
                    </div>
                  )}

                  {/* Auto Search Unreleased Toggle */}
                  {autoSearchEnabled && (
                    <div className="flex items-center justify-between ps-4 border-s-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="auto-search-unreleased" className="text-sm font-medium">
                          <InterfaceText source={"interface.search_unreleased_games_d867b734"} />
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText
                            source={"interface.include_unreleased_upcoming_delaye_b8e84e2f"}
                          />
                        </p>
                      </div>
                      <Switch
                        id="auto-search-unreleased"
                        checked={autoSearchUnreleased}
                        onCheckedChange={setAutoSearchUnreleased}
                      />
                    </div>
                  )}

                  {/* Default policy for newer versions of owned games */}
                  {autoSearchEnabled && (
                    <div className="flex flex-col gap-2 ps-4 border-s-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <div className="space-y-0.5">
                        <Label htmlFor="upgrade-policy-default" className="text-sm font-medium">
                          <InterfaceText source="interface.updates_for_owned_games_aa5802ec" />
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText source="interface.default_for_newer_versions_and_r_877810c9" />
                        </p>
                      </div>
                      <Select
                        value={upgradePolicy}
                        onValueChange={(value) => setUpgradePolicy(value as UpgradePolicy)}
                      >
                        <SelectTrigger
                          id="upgrade-policy-default"
                          className="h-10 w-full sm:h-9 sm:w-56 sm:shrink-0"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="notify">
                            <InterfaceText source="interface.notify_me_33a8c85a" />
                          </SelectItem>
                          <SelectItem value="auto">
                            <InterfaceText source="interface.download_automatically_e34deb24" />
                          </SelectItem>
                          <SelectItem value="off">
                            <InterfaceText source="interface.off_0dc6b4aa" />
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* Auto Download Toggle */}
                  {autoSearchEnabled && (
                    <div className="flex items-center justify-between ps-4 border-s-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="auto-download" className="text-sm font-medium">
                          <InterfaceText
                            source={"interface.auto_download_single_releases_82c7548f"}
                          />
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText
                            source={"interface.automatically_download_when_only_o_fafb8c8f"}
                          />
                        </p>
                      </div>
                      <Switch
                        id="auto-download"
                        checked={autoDownloadEnabled}
                        onCheckedChange={setAutoDownloadEnabled}
                      />
                    </div>
                  )}
                </div>

                {/* Preferred Platform */}
                <div className="space-y-2 pt-4 border-t">
                  <Label htmlFor="preferred-platform" className="text-sm font-medium">
                    <InterfaceText source={"interface.preferred_platform_346a3f41"} />
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.pre_filter_results_to_this_platfor_ba76b71f"}
                    />
                  </p>
                  <Select
                    value={preferredPlatform || "__none__"}
                    onValueChange={(v) => setPreferredPlatform(v === "__none__" ? "" : v)}
                  >
                    <SelectTrigger id="preferred-platform" className="w-full sm:w-48">
                      <SelectValue
                        placeholder="No preference"
                        data-i18n-placeholder={"interface.no_preference_a0a7792f"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">
                        <InterfaceText source={"interface.no_preference_a0a7792f"} />
                      </SelectItem>
                      {CANONICAL_PLATFORMS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 pt-4 border-t">
                  <Label htmlFor="linux-auto-search-policy" className="text-sm font-medium">
                    <InterfaceText source="interface.linux_compatibility_e0638f4d" />
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText source="interface.skip_wanted_games_that_are_not_p_1ec243ce" />
                  </p>
                  <Select
                    value={linuxAutoSearchPolicy}
                    onValueChange={(value) =>
                      isLinuxAutoSearchPolicy(value) && setLinuxAutoSearchPolicy(value)
                    }
                  >
                    <SelectTrigger id="linux-auto-search-policy" className="w-full sm:w-96">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LINUX_AUTO_SEARCH_POLICIES.map((policy) => (
                        <SelectItem key={policy} value={policy}>
                          <InterfaceText source={LINUX_AUTO_SEARCH_POLICY_LABELS[policy]} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex justify-end pt-4 border-t">
                  <Button
                    onClick={handleSaveAutoSearch}
                    disabled={updateSettingsMutation.isPending}
                    className="gap-2"
                  >
                    {updateSettingsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <InterfaceText source={"interface.save_auto_search_621dff66"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <AutoDownloadRulesSettings
              rules={downloadRules}
              onChange={setDownloadRules}
              onReset={() => setDownloadRules(null)}
            />
            <PreferredReleaseGroupsSettings
              preferredGroups={preferredReleaseGroups}
              filterByPreferredGroups={filterByPreferredGroups}
              onGroupsChange={setPreferredReleaseGroups}
              onFilterChange={setFilterByPreferredGroups}
            />
            <ReleaseNameBlacklistSettings
              blacklistTerms={releaseNameBlacklist}
              onTermsChange={setReleaseNameBlacklist}
            />
            <ReleaseScoringSettings settings={userSettings} />

            {/* Blacklisted Releases */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Ban className="h-5 w-5" />
                  <InterfaceText source={"interface.blacklisted_releases_a7ac765d"} />
                </CardTitle>
                <CardDescription>
                  <InterfaceText source={"interface.releases_hidden_from_search_result_583964af"} />
                </CardDescription>
              </CardHeader>
              <CardContent>
                {blacklistLoading ? (
                  <div className="text-sm text-muted-foreground">
                    <InterfaceText source={"interface.loading_17b11033"} />
                  </div>
                ) : blacklistError ? (
                  <div className="flex items-center gap-3 text-sm text-destructive">
                    <span>
                      <InterfaceText
                        source={"interface.could_not_load_blacklisted_release_0bc68193"}
                      />
                    </span>
                    <Button variant="outline" size="sm" onClick={() => refetchBlacklist()}>
                      <InterfaceText source={"interface.retry_8036af59"} />
                    </Button>
                  </div>
                ) : !Array.isArray(blacklistEntries) || blacklistEntries.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    <InterfaceText source={"interface.no_blacklisted_releases_adc5cc70"} />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(blacklistByGame).map(([gameId, entries]) => (
                      <div key={gameId}>
                        <h4 className="text-sm font-semibold mb-2">
                          {entries[0]?.gameTitle ?? (
                            <InterfaceText source="interface.unknown_game_6b8a9739" />
                          )}
                        </h4>
                        <div className="space-y-2">
                          {entries.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between rounded-md border p-3"
                            >
                              <div className="space-y-1">
                                <p className="text-sm font-medium leading-none">
                                  {entry.releaseTitle}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {entry.indexerName ? `${entry.indexerName} · ` : ""}
                                  {entry.createdAt
                                    ? new Date(entry.createdAt).toISOString().split("T")[0]
                                    : ""}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={formatInterfaceMessage(
                                  "interface.remove_title_from_blacklist_36f68958",
                                  { title: String(entry.releaseTitle ?? "") }
                                )}
                                data-i18n-aria-label={formatInterfaceMessage(
                                  "interface.remove_title_from_blacklist_36f68958",
                                  { title: String(entry.releaseTitle ?? "") }
                                )}
                                onClick={() =>
                                  removeBlacklistMutation.mutate({
                                    gameId: entry.gameId,
                                    id: entry.id,
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-6">
            <WebhookSubscriptionsCard />
            {/* Apprise Integration Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Bell className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-lg">
                      <InterfaceText source={"interface.apprise_push_notifications_bba1393f"} />
                    </CardTitle>
                  </div>
                  {appriseSettings?.configured ? (
                    <Badge
                      variant="default"
                      className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                    >
                      <InterfaceText source={"interface.connected_7bf69370"} />
                    </Badge>
                  ) : (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.not_configured_1164a60e"} />
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  <InterfaceText source="notifications.apprise_delivery_help" />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="apprise-mode">
                    <InterfaceText source={"interface.mode_534e7732"} />
                  </Label>
                  <Select
                    value={appriseMode}
                    onValueChange={(value) => {
                      if (value === "api" || value === "cli") setAppriseMode(value);
                    }}
                  >
                    <SelectTrigger id="apprise-mode" className="w-full sm:w-56">
                      <SelectValue
                        placeholder="Select mode"
                        data-i18n-placeholder={"interface.select_mode_28e36bb0"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="api">
                        <InterfaceText source={"interface.api_7aa6f0e7"} />
                      </SelectItem>
                      <SelectItem value="cli">
                        <InterfaceText source={"interface.cli_506a54a9"} />
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.api_mode_sends_notifications_to_a_2b629ab9"}
                    />{" "}
                    <code className="px-1">apprise</code>{" "}
                    <InterfaceText source={"interface.command_inside_questarrng_20a164aa"} />
                  </p>
                </div>
                {appriseMode === "api" && (
                  <div className="space-y-2">
                    <Label htmlFor="apprise-api-url">
                      <InterfaceText source={"interface.api_url_f74361be"} />{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="apprise-api-url"
                      dir="ltr"
                      type="text"
                      placeholder="http://apprise:8000"
                      data-i18n-placeholder={"http://apprise:8000"}
                      value={appriseApiUrl}
                      onChange={(e) => setAppriseApiUrl(e.target.value)}
                    />
                  </div>
                )}
                {appriseMode === "api" && (
                  <div className="space-y-2">
                    <Label htmlFor="apprise-key">
                      <InterfaceText source={"interface.config_key_052fb78c"} />{" "}
                      <span className="text-xs text-muted-foreground font-normal">
                        <InterfaceText source={"interface.optional_182d8232"} />
                      </span>
                    </Label>
                    <Input
                      id="apprise-key"
                      dir="ltr"
                      type="text"
                      placeholder="my-config-key"
                      value={appriseKey}
                      onChange={(e) => setAppriseKey(e.target.value)}
                      data-i18n-placeholder={"interface.my_config_key_f7e6ee42"}
                    />
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.persistent_mode_a_config_key_pre_c_74521930"}
                      />
                    </p>
                  </div>
                )}
                {appriseMode === "api" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="apprise-username">
                        <InterfaceText source={"interface.username_1c08d4d9"} />{" "}
                        <span className="text-xs text-muted-foreground font-normal">
                          <InterfaceText source={"interface.optional_182d8232"} />
                        </span>
                      </Label>
                      <Input
                        id="apprise-username"
                        type="text"
                        autoComplete="off"
                        value={appriseUsername}
                        onChange={(e) => setAppriseUsername(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apprise-password">
                        <InterfaceText source={"interface.password_2cc30838"} />{" "}
                        <span className="text-xs text-muted-foreground font-normal">
                          <InterfaceText source={"interface.optional_182d8232"} />
                        </span>
                      </Label>
                      <Input
                        id="apprise-password"
                        type="password"
                        autoComplete="new-password"
                        value={apprisePassword}
                        onChange={(e) => setApprisePassword(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-2">
                      <InterfaceText
                        source={"interface.only_needed_when_your_apprise_api_85738f38"}
                      />{" "}
                      <code className="px-1">
                        <InterfaceText source={"interface.apprise_auth_required_yes_d7d37032"} />
                      </code>
                      .
                    </p>
                    {(appriseUsername.trim() || apprisePassword) && isHttpUrl(appriseApiUrl) && (
                      <p className="text-xs text-amber-700 in-[.dark]:text-amber-500 sm:col-span-2">
                        <InterfaceText
                          source={"interface.this_api_url_uses_http_so_the_logi_75641c9c"}
                        />
                      </p>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="apprise-urls">
                    <InterfaceText source={"interface.notification_urls_0b2b92f8"} />{" "}
                    <span className="text-xs text-muted-foreground font-normal">
                      {appriseMode === "cli" ? (
                        <InterfaceText source={"interface.required_2e184401"} />
                      ) : (
                        <InterfaceText source={"interface.optional_182d8232"} />
                      )}
                    </span>
                  </Label>
                  <Textarea
                    id="apprise-urls"
                    dir="ltr"
                    placeholder={"discord://webhook/...\npushover://token@user/"}
                    data-i18n-placeholder={"discord://webhook/...\npushover://token@user/"}
                    value={appriseUrls}
                    onChange={(e) => setAppriseUrls(e.target.value)}
                    className="font-mono text-sm"
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.one_apprise_url_per_line_build_url_948da4b4"}
                    />{" "}
                    <a
                      href="https://appriseit.com/url-builder"
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline underline-offset-2"
                    >
                      <InterfaceText source={"appriseit.com/url-builder"} />
                    </a>
                    .
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    onClick={() =>
                      updateAppriseMutation.mutate(
                        appriseMode === "cli"
                          ? { mode: appriseMode, urls: appriseUrls.trim() }
                          : {
                              mode: appriseMode,
                              apiUrl: appriseApiUrl.trim(),
                              key: appriseKey.trim(),
                              urls: appriseUrls.trim(),
                              username: appriseUsername.trim(),
                              password: apprisePassword,
                            }
                      )
                    }
                    disabled={appriseSaveDisabled}
                  >
                    {updateAppriseMutation.isPending ? (
                      <InterfaceText source={"interface.saving_1ee0c88f"} />
                    ) : (
                      <InterfaceText source={"interface.save_4d2d5d68"} />
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => testAppriseMutation.mutate()}
                    disabled={testAppriseMutation.isPending || !appriseSettings?.configured}
                  >
                    {testAppriseMutation.isPending ? (
                      <InterfaceText source={"interface.sending_09d26e8d"} />
                    ) : (
                      <InterfaceText source={"interface.send_test_notification_36fbe4d8"} />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Notification Preferences Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  <InterfaceText source={"interface.notification_preferences_11868ae0"} />
                </CardTitle>
                <CardDescription>
                  <InterfaceText source={"interface.control_which_events_create_notifi_716d0d76"} />
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-6">
                  <Label htmlFor="notification-language">
                    <InterfaceText source="notifications.delivery_language" />
                  </Label>
                  <p id="notification-language-help" className="text-sm text-muted-foreground">
                    <InterfaceText source="notifications.delivery_language_help" />
                  </p>
                  <InterfaceLanguageSelect
                    id="notification-language"
                    value={normalizeNotificationLanguage(notifPrefs.language)}
                    onValueChange={(language) =>
                      saveNotificationPreferences({ ...notifPrefs, language })
                    }
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-start text-sm font-medium text-muted-foreground pb-3 pe-2 sm:pe-4">
                          <InterfaceText source={"interface.event_d02b533f"} />
                        </th>
                        <th className="text-center text-sm font-medium text-muted-foreground pb-3 px-3 sm:px-6 w-14 sm:w-24">
                          <InterfaceText source={"interface.in_app_b86ce8b8"} />
                        </th>
                        <th className="text-center text-sm font-medium text-muted-foreground pb-3 ps-3 sm:ps-6 w-14 sm:w-24">
                          <InterfaceText source={"interface.apprise_edd07871"} />
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {NOTIFICATION_EVENT_ROWS.map(({ key, label, group }, idx, arr) => {
                        const isGroupStart = idx > 0 && arr[idx - 1]!.group !== group;
                        return (
                          <tr
                            key={key}
                            className={`border-b last:border-0 ${isGroupStart ? "border-t-2 border-t-muted" : ""}`}
                          >
                            <td className="py-3 pe-2 sm:pe-4 text-sm">
                              <InterfaceText source={label} />
                            </td>
                            <td className="py-3 px-3 sm:px-6 text-center">
                              <Switch
                                aria-label={formatInterfaceMessage(
                                  "interface.in_app_label_3479d69a",
                                  {
                                    label: t(label),
                                  }
                                )}
                                data-i18n-aria-label={formatInterfaceMessage(
                                  "interface.in_app_label_3479d69a",
                                  {
                                    label: t(label),
                                  }
                                )}
                                checked={notifPrefs[key].inApp}
                                onCheckedChange={(checked) =>
                                  handleNotifPrefChange(key, "inApp", checked)
                                }
                              />
                            </td>
                            <td className="py-3 ps-3 sm:ps-6 text-center">
                              <div
                                title={
                                  !appriseSettings?.configured
                                    ? "Configure Apprise above to enable"
                                    : undefined
                                }
                                data-i18n-title={
                                  !appriseSettings?.configured
                                    ? "Configure Apprise above to enable"
                                    : undefined
                                }
                              >
                                <Switch
                                  aria-label={formatInterfaceMessage(
                                    "interface.apprise_label_c780bd91",
                                    {
                                      label: t(label),
                                    }
                                  )}
                                  data-i18n-aria-label={formatInterfaceMessage(
                                    "interface.apprise_label_c780bd91",
                                    {
                                      label: t(label),
                                    }
                                  )}
                                  checked={notifPrefs[key].apprise}
                                  onCheckedChange={(checked) =>
                                    handleNotifPrefChange(key, "apprise", checked)
                                  }
                                  disabled={!appriseSettings?.configured}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-6 space-y-4 border-t pt-4">
                  <div>
                    <h3 className="text-sm font-medium">
                      <InterfaceText
                        source={"interface.game_updates_and_new_packs_add_ons_b8e09d9f"}
                      />
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      <InterfaceText
                        source={"interface.choose_whether_shelved_and_complet_a4e89ead"}
                      />
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="notify-updates-shelved">
                      <InterfaceText source={"interface.notify_for_shelved_games_e4f94bc1"} />
                    </Label>
                    <Switch
                      id="notify-updates-shelved"
                      checked={notifPrefs.gameUpdates.includeShelved !== false}
                      onCheckedChange={(checked) =>
                        handleNotifPrefChange("gameUpdates", "includeShelved", checked)
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="notify-updates-completed">
                      <InterfaceText source={"interface.notify_for_completed_games_b03943d1"} />
                    </Label>
                    <Switch
                      id="notify-updates-completed"
                      checked={notifPrefs.gameUpdates.includeCompleted !== false}
                      onCheckedChange={(checked) =>
                        handleNotifPrefChange("gameUpdates", "includeCompleted", checked)
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="integrations" className="space-y-6">
            {/* API keys for external clients (Playnite extension, scripts) */}
            <ApiKeysCard />

            {/* Steam Integration Card */}
            <Card id="steam-config">
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Gamepad2 className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.steam_integration_a203ef31"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.sync_your_steam_wishlist_with_ques_01ad32b4"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <SteamApiKeySettings />
                <div className="flex flex-col space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="steam-id">
                      <InterfaceText source={"interface.steam_id_64_bit_8d9fc0cf"} />
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="steam-id"
                        placeholder="76561198..."
                        data-i18n-placeholder={"76561198..."}
                        value={steamIdInput}
                        onChange={(e) => setSteamIdInput(e.target.value)}
                      />
                      <Button
                        onClick={handleSaveSteamId}
                        disabled={updateSteamIdMutation.isPending}
                      >
                        {updateSteamIdMutation.isPending ? (
                          <InterfaceText source={"interface.saving_1ee0c88f"} />
                        ) : (
                          <InterfaceText source={"interface.save_id_cc835a85"} />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.enter_your_steamid64_to_sync_your_3ec224b1"}
                      />{" "}
                      <a
                        href="https://steamid.io"
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        <InterfaceText source={"steamid.io"} />
                      </a>
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="space-y-0.5">
                      <Label htmlFor="steam-sync-enabled" className="text-sm font-medium">
                        <InterfaceText source={"interface.auto_sync_wishlist_0ca589e5"} />
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.periodically_import_new_games_from_a19f2184"}
                        />
                      </p>
                    </div>
                    <Switch
                      id="steam-sync-enabled"
                      checked={steamSyncEnabled}
                      onCheckedChange={setSteamSyncEnabled}
                    />
                  </div>

                  {steamSyncEnabled && (
                    <div className="space-y-2 ps-4 border-s-2">
                      <Label htmlFor="steam-sync-interval" className="text-sm font-medium">
                        <InterfaceText source={"interface.sync_interval_hours_58ef5e61"} />
                      </Label>
                      <Input
                        id="steam-sync-interval"
                        type="number"
                        min="1"
                        max="168"
                        value={steamSyncIntervalHours}
                        onChange={(e) =>
                          setSteamSyncIntervalHours(
                            Math.min(168, Math.max(1, Number.parseInt(e.target.value) || 24))
                          )
                        }
                        className="w-32"
                      />
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.how_often_to_check_your_steam_wish_9ed34c61"}
                        />
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end pt-2 border-t">
                    <Button
                      onClick={handleSaveSteamSync}
                      disabled={updateSettingsMutation.isPending}
                      className="gap-2"
                    >
                      {updateSettingsMutation.isPending ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <InterfaceText source={"interface.saving_1ee0c88f"} />
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4" />
                          <InterfaceText source={"interface.save_sync_settings_e411f1f4"} />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <SteamPlaytimeSync />
            <SteamLibraryImport />
            <ItchLibraryImport />
            <AchievementsSettings />

            {/* Nexus Mods Card */}
            <Card id="nexusmods-config">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <NexusModsIcon className="h-5 w-5 text-amber-500" />
                    <CardTitle className="text-lg">
                      <InterfaceText source={"interface.nexus_mods_e6fcabbd"} />
                    </CardTitle>
                  </div>
                  {nexusmodsSettings?.configured ? (
                    <Badge
                      variant={nexusmodsSettings.source === "database" ? "default" : "secondary"}
                    >
                      {nexusmodsSettings.source === "database" ? (
                        <InterfaceText source={"interface.database_active_db205d79"} />
                      ) : (
                        <InterfaceText source={"interface.environment_variable_4d013c7a"} />
                      )}
                    </Badge>
                  ) : (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.not_configured_1e3ec8ee"} />
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.display_trending_mods_and_verify_i_57074f98"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="nexus-api-key">
                    <InterfaceText source={"interface.personal_api_key_11685eee"} />
                  </Label>
                  <div className="relative">
                    <Input
                      id="nexus-api-key"
                      type={showNexusApiKey ? "text" : "password"}
                      placeholder={
                        nexusmodsSettings?.configured
                          ? "Enter a new key to override the current one"
                          : "Enter your Nexus Mods API key"
                      }
                      data-i18n-placeholder={
                        nexusmodsSettings?.configured
                          ? "Enter a new key to override the current one"
                          : "Enter your Nexus Mods API key"
                      }
                      value={nexusApiKey}
                      onChange={(e) => setNexusApiKey(e.target.value)}
                      className="pe-10"
                    />
                    {nexusApiKey && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute end-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowNexusApiKey(!showNexusApiKey)}
                        aria-label={showNexusApiKey ? "Hide API key" : "Show API key"}
                        data-i18n-aria-label={showNexusApiKey ? "Hide API key" : "Show API key"}
                      >
                        {showNexusApiKey ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText source={"interface.get_your_personal_api_key_on_the_af959ae9"} />{" "}
                    <a
                      href="https://www.nexusmods.com/users/myaccount?tab=api"
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      <InterfaceText source={"interface.nexus_mods_account_page_3ee8780d"} />
                    </a>
                    <InterfaceText
                      source={"interface.rate_limits_500_req_hour_20_000_re_4daa9116"}
                    />
                    {nexusmodsSettings?.source === "env" && (
                      <span className="block mt-1">
                        <InterfaceText
                          source={"interface.the_key_environment_variable_is_se_ea4b0641"}
                          values={{ key: "NEXUSMODS_API_KEY" }}
                        />
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex justify-end pt-2 border-t">
                  <Button
                    onClick={handleSaveNexus}
                    disabled={updateNexusMutation.isPending || !nexusApiKey.trim()}
                    className="gap-2"
                  >
                    {updateNexusMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </>
                    ) : (
                      <>
                        <Key className="h-4 w-4" />
                        <InterfaceText source={"interface.save_api_key_8249adc7"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* TypeSafe (Jev) AI Card */}
            <Card id="typesafe-config">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Sparkles className="h-5 w-5 shrink-0 text-blue-500" />
                    <CardTitle className="text-lg">
                      <InterfaceText source={"interface.ai_release_analysis_typesafe_c8e3c82c"} />
                    </CardTitle>
                    <Badge
                      variant="outline"
                      className="gap-1 border-amber-600/50 text-amber-700 in-[.dark]:border-amber-500/50 in-[.dark]:text-amber-500"
                      title="Experimental feature: behavior and results may change between releases"
                      data-i18n-title={"interface.experimental_feature_behavior_and_c81027bd"}
                    >
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                      <InterfaceText source={"interface.experimental_de49995f"} />
                    </Badge>
                  </div>
                  {typesafeSettings?.configured ? (
                    <Badge variant="default">
                      <InterfaceText source={"interface.enabled_9c86e43e"} />
                    </Badge>
                  ) : (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.not_configured_1e3ec8ee"} />
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.optional_uses_typesafe_s_jev_model_19744054"} />{" "}
                  <span className="mt-2 block text-amber-700 in-[.dark]:text-amber-500">
                    <InterfaceText
                      source={"interface.experimental_jev_classifications_c_0385974c"}
                    />
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="typesafe-api-url">
                    <InterfaceText source={"interface.api_url_f74361be"} />
                  </Label>
                  <Input
                    id="typesafe-api-url"
                    type="text"
                    placeholder="https://api.typesafe.ai/v1/systemone"
                    data-i18n-placeholder={"https://api.typesafe.ai/v1/systemone"}
                    value={typesafeApiUrl}
                    onChange={(e) => setTypesafeApiUrl(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.leave_blank_to_use_typesafe_s_defa_5525c7b7"}
                    />
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="typesafe-api-key">
                    <InterfaceText source={"interface.api_key_4ef4c78c"} />
                  </Label>
                  <div className="relative">
                    <Input
                      id="typesafe-api-key"
                      type={showTypesafeApiKey ? "text" : "password"}
                      placeholder={
                        typesafeSettings?.configured
                          ? "Enter a new key to override the current one"
                          : "Enter your API key"
                      }
                      data-i18n-placeholder={
                        typesafeSettings?.configured
                          ? "Enter a new key to override the current one"
                          : "Enter your API key"
                      }
                      value={typesafeApiKey}
                      onChange={(e) => setTypesafeApiKey(e.target.value)}
                      className="pe-10"
                    />
                    {typesafeApiKey && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute end-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowTypesafeApiKey(!showTypesafeApiKey)}
                        aria-label={showTypesafeApiKey ? "Hide API key" : "Show API key"}
                        data-i18n-aria-label={showTypesafeApiKey ? "Hide API key" : "Show API key"}
                      >
                        {showTypesafeApiKey ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="typesafe-model">
                    <InterfaceText source={"interface.model_8285e8fa"} />
                  </Label>
                  <Input
                    id="typesafe-model"
                    type="text"
                    placeholder="jev-latest"
                    value={typesafeModel}
                    onChange={(e) => setTypesafeModel(e.target.value)}
                    data-i18n-placeholder={"interface.jev_latest_66cdcb76"}
                  />
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.leave_blank_for_typesafe_s_default_f020a6c2"}
                    />{" "}
                    <code className="text-[10px]">
                      <InterfaceText
                        source={"interface.https_openrouter_ai_api_alpha_de_503d8c71"}
                      />
                    </code>{" "}
                    <InterfaceText source={"interface.and_the_model_to_be8efa69"} />{" "}
                    <code className="text-[10px]">
                      <InterfaceText source={"interface.typesafe_jev_1_13_2540a9ba"} />
                    </code>
                    .
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t">
                  {typesafeSettings?.configured && (
                    <Button
                      variant="outline"
                      onClick={() => clearTypesafeMutation.mutate()}
                      disabled={clearTypesafeMutation.isPending}
                      className="gap-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      <InterfaceText source={"interface.disable_fe508d03"} />
                    </Button>
                  )}
                  <Button
                    onClick={handleSaveTypesafe}
                    disabled={
                      updateTypesafeMutation.isPending ||
                      (!typesafeApiKey.trim() && !typesafeSettings?.configured)
                    }
                    className="gap-2"
                  >
                    {updateTypesafeMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 motion-safe:animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </>
                    ) : (
                      <>
                        <Key className="h-4 w-4" />
                        <InterfaceText source={"interface.save_api_key_8249adc7"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card id="rawg-config">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Key className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source="interface.rawg_game_database_bbb5daf9" />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source="interface.optional_game_search_and_discovery_deb5487e" />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    <InterfaceText source="interface.status_005ef20f" />
                  </span>
                  <Badge variant={rawgSettings?.configured ? "default" : "secondary"}>
                    <InterfaceText
                      source={rawgSettings?.configured ? "Configured" : "Not configured"}
                    />
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rawg-api-key">
                    <InterfaceText source="interface.rawg_api_key_bda9facd" />
                  </Label>
                  <Input
                    id="rawg-api-key"
                    type="password"
                    autoComplete="new-password"
                    placeholder={
                      rawgSettings?.configured
                        ? "Enter a new key to replace the saved key"
                        : "Enter your RAWG API key"
                    }
                    data-i18n-placeholder={
                      rawgSettings?.configured
                        ? "Enter a new key to replace the saved key"
                        : "Enter your RAWG API key"
                    }
                    value={rawgApiKey}
                    onChange={(event) => setRawgApiKey(event.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    <a
                      className="underline"
                      href="https://rawg.io/apidocs"
                      target="_blank"
                      rel="noreferrer"
                    >
                      <InterfaceText source="interface.get_a_rawg_api_key_1b8fbe8c" />
                    </a>
                    <InterfaceText source="interface.the_key_is_encrypted_at_rest_rawg_124d64bf" />
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                  {rawgSettings?.configured && (
                    <Button variant="outline" onClick={removeRawg}>
                      <InterfaceText source="interface.remove_rawg_d29dbae0" />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={testRawg}
                    disabled={!rawgApiKey.trim() && !rawgSettings?.configured}
                  >
                    <InterfaceText source="interface.test_connection_e0f3b6b7" />
                  </Button>
                  <Button
                    onClick={saveRawg}
                    disabled={!rawgApiKey.trim() && !rawgSettings?.configured}
                  >
                    <InterfaceText source="interface.save_rawg_key_8a77d6d8" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* IGDB Card */}
            <Card id="igdb-config">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Key className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-lg">
                      <InterfaceText source={"interface.igdb_api_f1a9398f"} />
                    </CardTitle>
                    <IgdbHelpPopover />
                  </div>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.twitch_igdb_api_integration_for_ga_8cc71aab"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col space-y-2 pb-4 border-b">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">
                      <InterfaceText source={"interface.status_005ef20f"} />
                    </span>
                    {config?.igdb.configured ? (
                      <Badge variant={config.igdb.source === "database" ? "default" : "secondary"}>
                        {config.igdb.source === "database" ? (
                          <InterfaceText source={"interface.database_active_db205d79"} />
                        ) : (
                          <InterfaceText source={"interface.environment_variable_4d013c7a"} />
                        )}
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <InterfaceText source={"interface.not_configured_1e3ec8ee"} />
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.credentials_configured_here_will_o_aa117045"}
                    />
                  </p>
                </div>

                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="igdb-client-id">
                      <InterfaceText source={"interface.client_id_96a12137"} />
                    </Label>
                    <Input
                      id="igdb-client-id"
                      placeholder="Enter your IGDB Client ID"
                      value={igdbClientId}
                      onChange={(e) => setIgdbClientId(e.target.value)}
                      data-i18n-placeholder={"interface.enter_your_igdb_client_id_16fe6cb2"}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="igdb-client-secret">
                      <InterfaceText source={"interface.client_secret_603b406a"} />
                    </Label>
                    <div className="relative">
                      <Input
                        id="igdb-client-secret"
                        type={showClientSecret ? "text" : "password"}
                        placeholder={
                          config?.igdb.configured ? "********" : "Enter your IGDB Client Secret"
                        }
                        data-i18n-placeholder={
                          config?.igdb.configured ? undefined : "Enter your IGDB Client Secret"
                        }
                        value={igdbClientSecret}
                        onChange={(e) => setIgdbClientSecret(e.target.value)}
                        className="pe-10"
                      />
                      {igdbClientSecret && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute end-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                          onClick={() => setShowClientSecret(!showClientSecret)}
                          aria-label={
                            showClientSecret ? "Hide client secret" : "Show client secret"
                          }
                          data-i18n-aria-label={
                            showClientSecret ? "Hide client secret" : "Show client secret"
                          }
                        >
                          {showClientSecret ? (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <IgdbTestConnectionButton
                  clientId={igdbClientId}
                  clientSecret={igdbClientSecret || (config?.igdb.configured ? "********" : "")}
                  testEndpoint="/api/settings/igdb/test"
                />

                {/* Rate limit (formerly a standalone "Advanced" card) */}
                <div className="space-y-3 pt-4 border-t">
                  <Label htmlFor="igdb-rate-limit" className="text-sm font-medium">
                    <InterfaceText
                      source={"interface.igdb_api_rate_limit_requests_secon_e4b6912a"}
                    />
                  </Label>
                  <Input
                    id="igdb-rate-limit"
                    type="number"
                    min="1"
                    max="4"
                    value={igdbRateLimitPerSecond}
                    onChange={(e) => {
                      const parsed = Number.parseInt(e.target.value);
                      setIgdbRateLimitPerSecond(
                        Number.isNaN(parsed) ? 3 : Math.min(4, Math.max(1, parsed))
                      );
                    }}
                    className="w-32"
                  />
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>
                      <strong>
                        <InterfaceText
                          source={"interface.igdb_allows_4_requests_per_second_870ed676"}
                        />
                      </strong>{" "}
                      <InterfaceText
                        source={"interface.default_is_3_to_be_conservative_44697800"}
                      />
                    </p>
                    <p>
                      <InterfaceText
                        source={"interface.only_increase_if_you_experience_sl_b93f27d4"}
                      />
                    </p>
                    <p className="text-amber-500">
                      <InterfaceText
                        source={"interface.setting_too_high_may_result_in_api_1884d986"}
                      />
                    </p>
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t">
                  <Button
                    onClick={handleSaveIgdb}
                    disabled={
                      updateIgdbMutation.isPending || updateAdvancedSettingsMutation.isPending
                    }
                    className="gap-2"
                  >
                    {updateIgdbMutation.isPending || updateAdvancedSettingsMutation.isPending ? (
                      <span role="status" className="flex items-center gap-2">
                        <RefreshCw className="h-4 w-4 motion-safe:animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </span>
                    ) : (
                      <>
                        <Key className="h-4 w-4" />
                        <InterfaceText source={"interface.save_4d2d5d68"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* xREL.to Search Options */}
            <Card id="xrel-settings">
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Newspaper className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"xREL.to"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.alert_when_a_wanted_game_appears_o_a4cfd2e6"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="xrel-api-base" className="text-sm font-medium">
                      <InterfaceText source={"interface.api_base_url_9b11feb9"} />
                    </Label>
                    <Select value={xrelApiBase} onValueChange={setXrelApiBase}>
                      <SelectTrigger id="xrel-api-base" className="w-full font-mono text-sm">
                        <SelectValue
                          placeholder="Select API base URL"
                          data-i18n-placeholder={"interface.select_api_base_url_a0859c7f"}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="https://xrel-api.nfos.to">
                          <span lang="und" dir="auto">
                            <InterfaceText source={"https://xrel-api.nfos.to"} />
                          </span>{" "}
                          (
                          <InterfaceText source={"interface.mirror_recommended_feedc4c9"} />)
                        </SelectItem>
                        <SelectItem value="https://api.xrel.to">
                          <span lang="und" dir="auto">
                            <InterfaceText source={"https://api.xrel.to"} />
                          </span>{" "}
                          (
                          <InterfaceText source={"interface.official_often_blocked_3df52efc"} />)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.use_the_mirror_if_your_ip_is_block_a4f8c682"}
                      />
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="xrel-scene" className="text-sm font-medium">
                        <InterfaceText source={"interface.include_scene_releases_5240977b"} />
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.search_scene_releases_when_checkin_c56fadfd"}
                        />
                      </p>
                    </div>
                    <Switch
                      id="xrel-scene"
                      checked={xrelSceneReleases}
                      onCheckedChange={setXrelSceneReleases}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="xrel-p2p" className="text-sm font-medium">
                        <InterfaceText source={"interface.include_p2p_releases_7af16935"} />
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.search_p2p_releases_when_checking_fc4f71a3"}
                        />
                      </p>
                    </div>
                    <Switch
                      id="xrel-p2p"
                      checked={xrelP2pReleases}
                      onCheckedChange={setXrelP2pReleases}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4 border-t">
                  <Button
                    onClick={handleSaveXrel}
                    disabled={saveXrelMutation.isPending}
                    className="gap-2"
                  >
                    {saveXrelMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </>
                    ) : (
                      <>
                        <Newspaper className="h-4 w-4" />
                        <InterfaceText source={"interface.save_xrel_to_options_df03ede4"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="import" className="space-y-6">
            <ImportSettings />
          </TabsContent>

          <TabsContent value="system" className="space-y-6">
            <LibraryIntegrityCard />
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  <InterfaceText source={"interface.support_questarrng_8c08fa7e"} />
                </CardTitle>
                <CardDescription>
                  <InterfaceText source={"interface.help_maintain_this_fork_803fbbbb"} />
                </CardDescription>
              </CardHeader>
              <CardContent>
                <a
                  className="text-sm text-primary underline-offset-4 hover:underline"
                  href="https://ko-fi.com/snapetech"
                  target="_blank"
                  rel="noreferrer"
                >
                  <InterfaceText source={"interface.support_on_ko_fi_087c1029"} />
                </a>
              </CardContent>
            </Card>
            {/* Application Management */}
            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Server className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.maintenance_78166b20"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.application_maintenance_and_data_m_0b4352e2"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col space-y-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        <InterfaceText source={"interface.clear_downloads_cache_aa621d65"} />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.clear_cached_torrent_nzb_search_re_42f576aa"}
                        />
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        clearSearchCache();
                        toast({
                          title: "Downloads Cache Cleared",
                          description:
                            "Search results cache has been cleared. New searches will fetch fresh data.",
                        });
                      }}
                      className="gap-2 w-full sm:w-auto shrink-0"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <InterfaceText source={"interface.clear_cache_64d352e4"} />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col space-y-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        <InterfaceText source={"interface.refresh_metadata_daf38259"} />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.fill_missing_game_details_from_igdb__21c3c8df"}
                        />
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <Switch
                          id="overwrite-existing-game-metadata"
                          checked={overwriteExistingMetadata}
                          onCheckedChange={setOverwriteExistingMetadata}
                        />
                        <Label htmlFor="overwrite-existing-game-metadata" className="text-xs">
                          <InterfaceText source={"interface.replace_existing_metadata_c5d447c5"} />
                        </Label>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => refreshMetadataMutation.mutate()}
                      disabled={refreshMetadataMutation.isPending}
                      className="gap-2 w-full sm:w-auto shrink-0"
                    >
                      {refreshMetadataMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <InterfaceText source={"interface.refresh_all_bc21cf07"} />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col space-y-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        <InterfaceText source={"interface.check_library_health_3d7ddab6"} />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.find_games_whose_library_files_hav_b5640cf7"}
                        />
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => libraryHealthMutation.mutate()}
                      disabled={libraryHealthMutation.isPending}
                      className="gap-2 w-full sm:w-auto shrink-0"
                    >
                      {libraryHealthMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <InterfaceText source={"interface.check_library_6ceac5f0"} />
                    </Button>
                  </div>
                  {libraryHealthResult &&
                    (libraryHealthResult.drifted.length > 0 ||
                      libraryHealthResult.orphaned.length > 0) && (
                      <div className="mt-2 space-y-3 rounded-md border border-border p-3 text-xs">
                        {libraryHealthResult.drifted.length > 0 && (
                          <div>
                            <p className="font-medium text-amber-500">
                              <InterfaceText source={"interface.drifted_a0f50be5"} />
                              {libraryHealthResult.drifted.length})
                            </p>
                            <ul className="mt-1 space-y-1 text-muted-foreground">
                              {libraryHealthResult.drifted.map((g) => (
                                <li key={g.id}>
                                  {g.title} — {g.libraryPath}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {libraryHealthResult.orphaned.length > 0 && (
                          <div>
                            <p className="font-medium text-amber-500">
                              <InterfaceText source={"interface.orphaned_d769ea62"} />
                              {libraryHealthResult.orphaned.length})
                            </p>
                            <ul className="mt-1 space-y-1 text-muted-foreground">
                              {libraryHealthResult.orphaned.map((o) => (
                                <li key={o.path}>{o.path}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              </CardContent>
            </Card>

            {/* Telemetry */}
            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Radio className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.telemetry_6796a220"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.help_improve_questarrng_by_automat_8a3e786a"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5 pe-4">
                    <Label htmlFor="telemetry-enabled" className="text-sm font-medium">
                      <InterfaceText
                        source={"interface.automatically_send_error_reports_9fb91725"}
                      />
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.off_by_default_when_questarrng_det_3f062622"}
                      />
                    </p>
                  </div>
                  <Switch
                    id="telemetry-enabled"
                    checked={telemetryEnabled}
                    onCheckedChange={setTelemetryEnabled}
                  />
                </div>
                <div className="flex justify-end pt-4 border-t">
                  <Button
                    onClick={handleSaveTelemetry}
                    disabled={updateSettingsMutation.isPending}
                    className="gap-2"
                  >
                    {updateSettingsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <InterfaceText source={"interface.saving_1ee0c88f"} />
                      </>
                    ) : (
                      <>
                        <Radio className="h-4 w-4" />
                        <InterfaceText source={"interface.save_telemetry_5d5b3467"} />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Downloader Debug Logging */}
            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Server className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.downloader_debug_logging_6a06188c"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.log_downloader_response_status_hea_23f65347"} />
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="downloader-debug-logging" className="text-sm font-medium">
                      <InterfaceText source={"interface.log_full_downloader_responses_90b9d895"} />
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.applies_immediately_and_affects_al_131c1b17"}
                      />
                    </p>
                    {isDownloaderDebugLoggingError && (
                      <p className="text-xs text-destructive">
                        <InterfaceText
                          source={"interface.failed_to_load_the_current_setting_7d40132e"}
                        />
                      </p>
                    )}
                  </div>
                  <Switch
                    id="downloader-debug-logging"
                    checked={downloaderDebugLogging?.enabled ?? false}
                    disabled={
                      isDownloaderDebugLoggingLoading ||
                      isDownloaderDebugLoggingError ||
                      updateDownloaderDebugLoggingMutation.isPending
                    }
                    onCheckedChange={(checked) =>
                      updateDownloaderDebugLoggingMutation.mutate(checked)
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="account-security" className="space-y-6">
            <PasswordSettings />

            <Card>
              <CardHeader>
                <div className="flex items-center space-x-3">
                  <Lock className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">
                    <InterfaceText source={"interface.ssl_https_configuration_47a8cb29"} />
                  </CardTitle>
                </div>
                <CardDescription>
                  <InterfaceText source={"interface.configure_secure_access_to_questar_bb27de21"} />
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {sslSettings && (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label htmlFor="ssl-enabled" className="text-sm font-medium">
                          <InterfaceText source={"interface.enable_ssl_6b9b55bc"} />
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText source={"interface.turn_on_https_support_cf51c935"} />
                        </p>
                      </div>
                      <Switch
                        id="ssl-enabled"
                        checked={sslEnabled}
                        onCheckedChange={setSslEnabled}
                      />
                    </div>

                    {sslEnabled && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="ssl-port">
                            <InterfaceText source={"interface.ssl_port_b0c2ea40"} />
                          </Label>
                          <Input
                            id="ssl-port"
                            type="number"
                            value={sslPort}
                            disabled
                            className="w-32 bg-muted"
                          />
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.configured_via_ssl_port_environmen_23330d57"}
                            />
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cert-path">
                            <InterfaceText source={"interface.certificate_path_crt_pem_6076795a"} />
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              id="cert-path"
                              value={sslCertPath}
                              onChange={(e) => setSslCertPath(e.target.value)}
                              placeholder="/path/to/server.crt"
                              data-i18n-placeholder={"/path/to/server.crt"}
                            />
                            <Button variant="outline" onClick={() => setIsCertBrowserOpen(true)}>
                              <InterfaceText source={"navigation.browse"} />
                            </Button>
                          </div>
                          <PathBrowser
                            isOpen={isCertBrowserOpen}
                            onClose={() => setIsCertBrowserOpen(false)}
                            onSelect={(path) => setSslCertPath(path)}
                            initialPath={sslCertPath}
                            title="Select Certificate File"
                            extensions={[".crt", ".pem", ".cer"]}
                            data-i18n-title={"interface.select_certificate_file_0c3b6284"}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="key-path">
                            <InterfaceText source={"interface.private_key_path_key_462cd8d6"} />
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              id="key-path"
                              value={sslKeyPath}
                              onChange={(e) => setSslKeyPath(e.target.value)}
                              placeholder="/path/to/server.key"
                              data-i18n-placeholder={"/path/to/server.key"}
                            />
                            <Button variant="outline" onClick={() => setIsKeyBrowserOpen(true)}>
                              <InterfaceText source={"navigation.browse"} />
                            </Button>
                          </div>
                          <PathBrowser
                            isOpen={isKeyBrowserOpen}
                            onClose={() => setIsKeyBrowserOpen(false)}
                            onSelect={(path) => setSslKeyPath(path)}
                            initialPath={sslKeyPath}
                            title="Select Private Key File"
                            extensions={[".key", ".pem"]}
                            data-i18n-title={"interface.select_private_key_file_b443e8e9"}
                          />
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <Label htmlFor="ssl-redirect">
                                <InterfaceText source={"interface.force_https_658cb10d"} />
                              </Label>
                              <p className="text-xs text-muted-foreground">
                                <InterfaceText
                                  source={"interface.redirect_all_http_traffic_to_https_457a4b19"}
                                />
                              </p>
                            </div>
                            <Switch
                              id="ssl-redirect"
                              checked={sslRedirectHttp}
                              onCheckedChange={setSslRedirectHttp}
                            />
                          </div>

                          {sslRedirectHttp && (
                            <Alert className="border-orange-500/50 bg-orange-500/10">
                              <AlertCircle className="h-4 w-4 text-orange-500" />
                              <AlertTitle>
                                <InterfaceText
                                  source={"interface.http_port_will_be_disabled_64019f87"}
                                />
                              </AlertTitle>
                              <AlertDescription>
                                <InterfaceText
                                  source={"interface.when_https_redirect_is_enabled_the_32befb82"}
                                />
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>

                        <div className="pt-4 border-t">
                          <h4 className="text-sm font-medium mb-4">
                            <InterfaceText source={"interface.certificate_status_4c867c32"} />
                          </h4>

                          {certInfo ? (
                            <div className="rounded-md border bg-card text-card-foreground shadow-sm mb-6 p-4 space-y-3">
                              <div className="flex items-center gap-2 mb-2">
                                {certInfo.valid ? (
                                  <ShieldCheck className="h-5 w-5 text-green-500" />
                                ) : (
                                  <ShieldAlert className="h-5 w-5 text-red-500" />
                                )}
                                <span className="font-semibold">
                                  {certInfo.selfSigned ? (
                                    <InterfaceText
                                      source={"interface.self_signed_certificate_9ab26329"}
                                    />
                                  ) : (
                                    <InterfaceText
                                      source={"interface.valid_certificate_b06fc822"}
                                    />
                                  )}
                                </span>
                              </div>

                              <div className="grid gap-1 text-sm text-muted-foreground">
                                <div className="flex justify-between">
                                  <span>
                                    <InterfaceText source={"interface.issued_to_fe5a22d5"} />
                                  </span>
                                  <span className="font-mono text-xs">
                                    {certInfo.subject ? (
                                      certInfo.subject.split(",")[0]
                                    ) : (
                                      <InterfaceText source={"interface.unknown_cc200e59"} />
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span>
                                    <InterfaceText source={"interface.issued_by_365db831"} />
                                  </span>
                                  <span className="font-mono text-xs">
                                    {certInfo.issuer ? (
                                      certInfo.issuer.split(",")[0]
                                    ) : (
                                      <InterfaceText source={"interface.unknown_cc200e59"} />
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    <span>
                                      <InterfaceText source={"interface.valid_until_93da469d"} />
                                    </span>
                                  </div>
                                  <span>
                                    {certInfo.validTo ? (
                                      new Date(certInfo.validTo).toLocaleDateString(
                                        getRegionalLocale()
                                      )
                                    ) : (
                                      <InterfaceText source={"interface.unknown_cc200e59"} />
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground mb-4">
                              <InterfaceText
                                source={"interface.no_valid_certificate_information_f_bfbc179d"}
                              />
                            </p>
                          )}

                          <div className="space-y-4">
                            {certInfo?.selfSigned ? (
                              <div>
                                <p className="text-xs text-muted-foreground mb-2">
                                  <InterfaceText
                                    source={"interface.you_are_using_a_self_signed_certif_5b0da1ed"}
                                  />
                                </p>
                                <Button
                                  variant="outline"
                                  onClick={() => generateCertMutation.mutate()}
                                  disabled={generateCertMutation.isPending}
                                >
                                  {generateCertMutation.isPending ? (
                                    <InterfaceText source={"interface.renewing_851b7c90"} />
                                  ) : (
                                    <InterfaceText
                                      source={"interface.renew_self_signed_certificate_63c365e8"}
                                    />
                                  )}
                                </Button>
                              </div>
                            ) : (
                              <div>
                                <p className="text-xs text-muted-foreground mb-2">
                                  <InterfaceText
                                    source={"interface.generate_a_self_signed_certificate_0cfb613b"}
                                  />
                                  <br />
                                  <span className="text-amber-500 font-semibold">
                                    <InterfaceText source={"interface.warning_8019d0ef"} />
                                  </span>{" "}
                                  <InterfaceText
                                    source={"interface.browsers_will_show_a_security_warn_97a22b08"}
                                  />
                                </p>
                                <Button
                                  variant="outline"
                                  onClick={() => generateCertMutation.mutate()}
                                  disabled={
                                    generateCertMutation.isPending ||
                                    (!!certInfo && !certInfo.selfSigned)
                                  }
                                >
                                  {generateCertMutation.isPending ? (
                                    <InterfaceText source={"interface.generating_a5bfb869"} />
                                  ) : (
                                    <InterfaceText
                                      source={"interface.generate_self_signed_certificate_e87bee34"}
                                    />
                                  )}
                                </Button>
                                {!!certInfo && !certInfo.selfSigned && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    <InterfaceText
                                      source={
                                        "interface.certificate_generation_disabled_be_3f9d057b"
                                      }
                                    />
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-4 border-t space-y-4">
                          <h4 className="text-sm font-medium">
                            <InterfaceText source={"interface.upload_certificate_310113eb"} />
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor="cert-upload">
                                <InterfaceText
                                  source={"interface.certificate_file_crt_pem_aca73157"}
                                />
                              </Label>
                              <div className="flex items-center gap-2">
                                <Input
                                  id="cert-upload"
                                  type="file"
                                  accept=".crt,.pem,.cer"
                                  className="hidden"
                                  ref={certInputRef}
                                  onChange={(e) => setSelectedCert(e.target.files?.[0] || null)}
                                />
                                <Label
                                  htmlFor="cert-upload"
                                  className={`flex h-10 w-full cursor-pointer items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${selectedCert ? "text-primary border-primary" : "text-muted-foreground"}`}
                                >
                                  <Upload className="me-2 h-4 w-4" />
                                  {selectedCert ? (
                                    selectedCert.name
                                  ) : (
                                    <InterfaceText
                                      source={"interface.select_certificate_file_0c3b6284"}
                                    />
                                  )}
                                </Label>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="key-upload">
                                <InterfaceText
                                  source={"interface.private_key_file_key_pem_b78112f6"}
                                />
                              </Label>
                              <div className="flex items-center gap-2">
                                <Input
                                  id="key-upload"
                                  type="file"
                                  accept=".key,.pem"
                                  className="hidden"
                                  ref={keyInputRef}
                                  onChange={(e) => setSelectedKey(e.target.files?.[0] || null)}
                                />
                                <Label
                                  htmlFor="key-upload"
                                  className={`flex h-10 w-full cursor-pointer items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${selectedKey ? "text-primary border-primary" : "text-muted-foreground"}`}
                                >
                                  <Upload className="me-2 h-4 w-4" />
                                  {selectedKey ? (
                                    selectedKey.name
                                  ) : (
                                    <InterfaceText
                                      source={"interface.select_private_key_file_b443e8e9"}
                                    />
                                  )}
                                </Label>
                              </div>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => uploadCertMutation.mutate()}
                            disabled={!selectedCert || !selectedKey || uploadCertMutation.isPending}
                          >
                            {uploadCertMutation.isPending ? (
                              <InterfaceText source={"interface.uploading_dfcc9e32"} />
                            ) : (
                              <InterfaceText source={"interface.upload_certificate_key_24997156"} />
                            )}
                          </Button>
                        </div>
                      </>
                    )}

                    <div className="flex justify-end pt-4 border-t">
                      <Button onClick={handleSaveSsl} disabled={updateSslMutation.isPending}>
                        {updateSslMutation.isPending ? (
                          <InterfaceText source={"interface.saving_1ee0c88f"} />
                        ) : (
                          <InterfaceText source={"interface.save_ssl_settings_5059ba7f"} />
                        )}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
