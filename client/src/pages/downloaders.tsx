import { ServiceMessageError } from "@shared/service-messages";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import type { ServiceMessageResult } from "@shared/service-messages";
import { useMemo, useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiFetch, throwIfResNotOk, queryClient } from "@/lib/queryClient";
import { asZodType, cn, compareEnabledPriorityName } from "@/lib/utils";
import {
  getInterfaceCollator,
  useInterfaceLanguage,
  formatInterfaceMessage,
} from "@/lib/interface-locale";
import { Plus, Edit, Trash2, Check, X, Activity, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { RequiredFormLabel } from "@/components/ui/required-form-label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertDownloaderSchema, type Downloader, type InsertDownloader } from "@shared/schema";
import {
  canFetchHosterLinks,
  getHosterCaps,
  isUsenetDownloaderType,
} from "@shared/downloader-types";
import { parseJsonObject } from "@shared/json-object-utils";
import { useToast } from "@/hooks/use-toast";
import { getDownloadTypeColor } from "@/lib/downloads-utils";
import PageHeader from "@/components/PageHeader";
import { PriorityInput } from "@/components/PriorityInput";
import { InterfaceText } from "@/components/InterfaceText";
import HosterCapsEditor from "@/components/HosterCapsEditor";

const downloaderTypes = [
  { value: "transmission", label: "Transmission", protocol: "torrent" },
  { value: "rtorrent", label: "rTorrent", protocol: "torrent" },
  { value: "qbittorrent", label: "qBittorrent", protocol: "torrent" },
  { value: "synology", label: "Synology Download Station", protocol: "torrent" },
  { value: "deluge", label: "Deluge", protocol: "torrent" },
  { value: "realdebrid", label: "Real-Debrid", protocol: "torrent" },
  { value: "torbox", label: "TorBox", protocol: "torrent" },
  { value: "alldebrid", label: "AllDebrid", protocol: "torrent" },
  { value: "sabnzbd", label: "SABnzbd", protocol: "usenet" },
  { value: "nzbget", label: "NZBGet", protocol: "usenet" },
] as const;

function isUsenetDownloader(type: string): boolean {
  return isUsenetDownloaderType(type);
}

function getDefaultDownloaderPort(type: string, useSsl: boolean): number | undefined {
  switch (type) {
    case "qbittorrent":
      return 8080;
    case "transmission":
      return 9091;
    case "sabnzbd":
      return 8080;
    case "nzbget":
      return 6789;
    case "synology":
      return useSsl ? 5001 : 5000;
    case "deluge":
      return 8112;
    default:
      return undefined;
  }
}

function getDownloaderPortPlaceholder(type: string, useSsl: boolean): string {
  const defaultPort = getDefaultDownloaderPort(type, useSsl);
  return defaultPort ? String(defaultPort) : "80 or 443";
}

function parseIntegerInput(value: string): number | undefined {
  if (value.trim() === "") {
    return undefined;
  }

  const parsedValue = Number.parseInt(value, 10);
  return Number.isNaN(parsedValue) ? undefined : parsedValue;
}

/**
 * Parses a priority input and uses a fallback when the value is invalid or empty.
 *
 * @param value - The priority input to parse
 * @param fallback - The value to use when parsing fails
 * @returns The parsed integer or the fallback value
 */
function parsePriorityInput(value: string, fallback: number): number {
  const parsedValue = parseIntegerInput(value);
  return parsedValue ?? fallback;
}

// SABnzbd's default archive password lives in the free-form per-type `settings`
// JSON blob, alongside qBittorrent's `initialState`. Kept as pure functions so
/**
 * Reads the archive password from serialized downloader settings.
 *
 * @param settingsJson - The serialized settings object.
 * @returns The archive password, or an empty string when none is configured.
 */

export function getArchivePasswordFromSettings(settingsJson: string | undefined | null): string {
  const settings = parseJsonObject(settingsJson);
  return typeof settings.archivePassword === "string" ? settings.archivePassword : "";
}

/**
 * Updates the archive password in serialized downloader settings.
 *
 * @param settingsJson - The serialized settings to update.
 * @param password - The archive password to store; an empty value removes it.
 * @returns The updated settings serialized as JSON.
 */
export function setArchivePasswordInSettings(
  settingsJson: string | undefined | null,
  password: string
): string {
  const settings = parseJsonObject(settingsJson);
  if (password) {
    settings.archivePassword = password;
  } else {
    delete settings.archivePassword;
  }
  return JSON.stringify(settings);
}

function getQBittorrentAuthMode(settingsJson: string | undefined | null): "session" | "api_key" {
  return parseJsonObject(settingsJson).authMode === "api_key" ? "api_key" : "session";
}

function setQBittorrentAuthMode(
  settingsJson: string | undefined | null,
  mode: "session" | "api_key"
): string {
  const settings = parseJsonObject(settingsJson);
  if (mode === "api_key") settings.authMode = mode;
  else delete settings.authMode;
  return Object.keys(settings).length > 0 ? JSON.stringify(settings) : "";
}

interface ArchivePasswordFieldProps {
  readonly form: UseFormReturn<InsertDownloader>;
}

/**
 * Renders an optional archive-password field for a downloader form.
 *
 * @param form - The downloader form whose serialized settings contain the archive password
 * @returns The archive-password form field and its explanatory description
 */
export function ArchivePasswordField({ form }: ArchivePasswordFieldProps) {
  return (
    <FormItem>
      <FormLabel>
        <InterfaceText source={"interface.default_archive_password_optional_7acde024"} />
      </FormLabel>
      <FormControl>
        <Input
          type="password"
          placeholder="e.g. 404"
          value={getArchivePasswordFromSettings(form.watch("settings"))}
          onChange={(e) => {
            form.setValue(
              "settings",
              setArchivePasswordInSettings(form.getValues("settings"), e.target.value)
            );
          }}
          data-testid="input-downloader-archive-password"
          data-i18n-placeholder={"interface.e_g_404_c875c07b"}
        />
      </FormControl>
      <FormDescription className="text-xs">
        <InterfaceText source={"interface.applied_automatically_to_every_dow_71511458"} />
      </FormDescription>
    </FormItem>
  );
}

/**
 * Provides an editable priority control constrained to values from 1 through 100.
 *
 * @param id - Identifier of the downloader whose priority is being edited
 * @param priority - Current downloader priority
 * @param onSave - Callback invoked when the priority changes
 */
function PriorityControl({
  id,
  priority,
  onSave,
}: {
  id: string;
  priority: number;
  onSave: (id: string, priority: number) => void;
}) {
  return <PriorityInput id={id} priority={priority} onSave={onSave} />;
}

/**
 * Manages configured downloader clients, including creation, editing, deletion, status changes, priority updates, and connection testing.
 */
export default function DownloadersPage() {
  const { language: interfaceLanguage, t } = useInterfaceLanguage();
  const nameCollator = useMemo(() => getInterfaceCollator(interfaceLanguage), [interfaceLanguage]);
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDownloader, setEditingDownloader] = useState<Downloader | null>(null);
  const passwordsByType = useRef<Record<string, string>>({});
  const [testingDownloaderId, setTestingDownloaderId] = useState<string | null>(null);
  const [realDebridAuth, setRealDebridAuth] = useState<{
    downloaderId: string;
    handle: string;
    userCode: string;
    verificationUrl: string;
    intervalSeconds: number;
  } | null>(null);
  const [connectedRealDebridId, setConnectedRealDebridId] = useState<string | null>(null);

  const { data: downloaders = [], isLoading } = useQuery<Downloader[]>({
    queryKey: ["/api/downloaders"],
  });

  const sortedActiveDownloaders = useMemo(() => {
    return [...downloaders].sort((a, b) => compareEnabledPriorityName(a, b, nameCollator));
  }, [downloaders, nameCollator]);

  const addMutation = useMutation({
    mutationFn: async (data: InsertDownloader) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch("/api/downloaders", {
        method: "POST",
        headers,
        body: JSON.stringify(data),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
      setIsDialogOpen(false);
      setEditingDownloader(null);
      toast({ title: "Downloader added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add downloader", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertDownloader> }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/downloaders/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(data),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
      setIsDialogOpen(false);
      setEditingDownloader(null);
      toast({ title: "Downloader updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update downloader", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiFetch(`/api/downloaders/${id}`, {
        method: "DELETE",
      });
      await throwIfResNotOk(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
      toast({ title: "Downloader deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete downloader", variant: "destructive" });
    },
  });

  const toggleEnabledMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/downloaders/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ enabled }),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
    },
  });

  const updatePriorityMutation = useMutation({
    mutationFn: async ({ id, priority }: { id: string; priority: number }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/downloaders/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ priority }),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (data: { id?: string; formData?: InsertDownloader }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (data.id) {
        // Test existing downloader by ID
        const response = await apiFetch(`/api/downloaders/${data.id}/test`, {
          method: "POST",
          headers,
        });
        await throwIfResNotOk(response);
        return response.json() as Promise<ServiceMessageResult>;
      } else if (data.formData) {
        // Test with form data (new downloader)
        const response = await apiFetch(`/api/downloaders/test`, {
          method: "POST",
          headers,
          body: JSON.stringify(data.formData),
        });
        await throwIfResNotOk(response);
        return response.json() as Promise<ServiceMessageResult>;
      } else {
        throw new ServiceMessageError("service.client_test_input_required", {
          id: "id",
          formData: "formData",
        });
      }
    },
    onMutate: (data) => {
      setTestingDownloaderId(data.id || "new");
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Connection successful",
          description: <ServiceMessageText message={data.message} metadata={data} />,
        });
      } else {
        toast({
          title: "Connection failed",
          description: <ServiceMessageText message={data.message} metadata={data} />,
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Test failed",
        description: (
          <ApiErrorDescription error={error} fallbackSource="interface.unknown_error_ce512b43" />
        ),
        variant: "destructive",
      });
    },
    onSettled: () => {
      setTestingDownloaderId(null);
    },
  });

  const startRealDebridAuthMutation = useMutation({
    mutationFn: async (downloaderId: string) => {
      const response = await apiFetch(`/api/downloaders/${downloaderId}/realdebrid/auth/start`, {
        method: "POST",
      });
      await throwIfResNotOk(response);
      const body = await response.json();
      return { downloaderId, ...body } as {
        downloaderId: string;
        handle: string;
        userCode: string;
        verificationUrl: string;
        intervalSeconds: number;
      };
    },
    onSuccess: setRealDebridAuth,
    onError: (error) => {
      toast({
        title: "Could not link Real-Debrid",
        description: <ApiErrorDescription error={error} fallbackSource="Try again." />,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (!realDebridAuth) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const response = await apiFetch(
          `/api/downloaders/${realDebridAuth.downloaderId}/realdebrid/auth/poll`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ handle: realDebridAuth.handle }),
          }
        );
        await throwIfResNotOk(response);
        const body = await response.json();
        if (cancelled) return;
        if (body.status === "connected") {
          setConnectedRealDebridId(realDebridAuth.downloaderId);
          setRealDebridAuth(null);
          queryClient.invalidateQueries({ queryKey: ["/api/downloaders"] });
          toast({
            title: "Real-Debrid connected",
            description: "The account is ready for downloads.",
          });
          return;
        }
        const waitSeconds = Math.max(realDebridAuth.intervalSeconds, Number(body.waitSeconds) || 0);
        timer = setTimeout(poll, waitSeconds * 1000);
      } catch (error) {
        if (cancelled) return;
        setRealDebridAuth(null);
        toast({
          title: "Real-Debrid account linking stopped",
          description: (
            <ApiErrorDescription error={error} fallbackSource="Start the connection again." />
          ),
          variant: "destructive",
        });
      }
    };
    timer = setTimeout(poll, realDebridAuth.intervalSeconds * 1000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [realDebridAuth, toast]);

  const form = useForm<InsertDownloader>({
    resolver: zodResolver(asZodType<InsertDownloader>(insertDownloaderSchema)),
    defaultValues: {
      name: "",
      type: "transmission",
      url: "",
      port: undefined,
      useSsl: false,
      urlPath: "",
      username: "",
      password: "",
      enabled: true,
      priority: 1,
      downloadPath: "",
      category: "games",
      addStopped: false,
      removeCompleted: false,
      postImportCategory: "",
      settings: "",
      allowSelfSignedCertificate: false,
      allowInsecureLan: false,
    },
  });
  const isRealDebrid = form.watch("type") === "realdebrid";
  const currentType = form.watch("type");
  const canUseHosterCaps = canFetchHosterLinks({
    type: currentType,
    settings: form.watch("settings"),
  });
  const hosterCaps = Object.fromEntries(
    getHosterCaps(form.watch("settings")).map((cap) => [cap.host, cap.bytesPerDay / 1024 ** 3])
  );
  const isQBittorrentApiKeyAuth =
    form.watch("type") === "qbittorrent" &&
    getQBittorrentAuthMode(form.watch("settings")) === "api_key";
  const isRealDebridConnected = Boolean(
    (editingDownloader?.type === "realdebrid" && editingDownloader.password) ||
    (editingDownloader && connectedRealDebridId === editingDownloader.id)
  );
  const activeRealDebridAuth =
    realDebridAuth && realDebridAuth.downloaderId === editingDownloader?.id ? realDebridAuth : null;

  const onSubmit = (data: InsertDownloader) => {
    const password =
      editingDownloader && data.password === "********"
        ? (editingDownloader.password ?? "")
        : data.password;
    data = { ...data, password };
    if (editingDownloader) {
      updateMutation.mutate({ id: editingDownloader.id, data });
    } else {
      addMutation.mutate(data);
    }
  };

  const handleEdit = (downloader: Downloader) => {
    setEditingDownloader(downloader);
    passwordsByType.current = { [downloader.type]: downloader.password ?? "" };
    setRealDebridAuth(null);
    form.reset({
      name: downloader.name,
      type: downloader.type,
      url: downloader.url,
      port: downloader.port ?? undefined,
      useSsl: downloader.useSsl ?? false,
      urlPath: downloader.urlPath ?? "",
      username: downloader.username ?? "",
      password: downloader.password ?? "",
      enabled: downloader.enabled,
      priority: downloader.priority,
      downloadPath: downloader.downloadPath ?? "",
      category: downloader.category ?? "games",
      addStopped: downloader.addStopped ?? false,
      removeCompleted: downloader.removeCompleted ?? false,
      postImportCategory: downloader.postImportCategory ?? "",
      settings: downloader.settings ?? "",
      allowSelfSignedCertificate: downloader.allowSelfSignedCertificate ?? false,
      allowInsecureLan: downloader.allowInsecureLan ?? false,
    });
    setIsDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingDownloader(null);
    passwordsByType.current = {};
    setRealDebridAuth(null);
    form.reset({
      name: "",
      type: "transmission",
      url: "",
      port: undefined,
      useSsl: false,
      urlPath: "",
      username: "",
      password: "",
      enabled: true,
      priority: 1,
      downloadPath: "",
      category: "games",
      addStopped: false,
      removeCompleted: false,
      postImportCategory: "",
      settings: "",
      allowSelfSignedCertificate: false,
      allowInsecureLan: false,
    });
    setIsDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="h-full overflow-auto p-4 md:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 sm:h-9 sm:w-36" />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="mb-4 rounded-lg border bg-card p-4 md:p-6">
            <div className="flex justify-between items-start gap-3">
              <div className="space-y-2 flex-1">
                <Skeleton className="h-5 w-32" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-20" />
                </div>
              </div>
              <div className="flex gap-1.5">
                <Skeleton className="h-11 w-11 md:h-9 md:w-9" />
                <Skeleton className="h-11 w-11 md:h-9 md:w-9" />
                <Skeleton className="h-11 w-11 md:h-9 md:w-9" />
                <Skeleton className="h-11 w-11 md:h-9 md:w-9" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4 md:p-6">
      <PageHeader
        title="Downloaders"
        data-i18n-title={"navigation.downloaders"}
        description="Manage download clients for automated downloads. Downloads use priority order with automatic fallback; Real-Debrid files are copied back to QuestarrNG before import."
        actions={
          <Button
            className="h-10 justify-center sm:h-9"
            onClick={handleAdd}
            data-testid="button-add-downloader"
          >
            <Plus className="h-4 w-4 me-2" />
            <InterfaceText source={"interface.add_downloader_54f092f3"} />
          </Button>
        }
      />

      <div className="grid gap-4">
        {sortedActiveDownloaders.length > 0 ? (
          sortedActiveDownloaders.map((downloader: Downloader) => (
            <Card
              key={downloader.id}
              className={cn(!downloader.enabled && "bg-muted/30")}
              data-testid={`card-downloader-${downloader.id}`}
            >
              <CardHeader className="space-y-2">
                {/* Row 1: name + action buttons */}
                <div className="flex items-center justify-between gap-3">
                  <CardTitle
                    className={cn(
                      "min-w-0 truncate text-base md:text-lg",
                      !downloader.enabled && "text-muted-foreground"
                    )}
                  >
                    {downloader.name}
                  </CardTitle>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => testConnectionMutation.mutate({ id: downloader.id })}
                      disabled={testingDownloaderId === downloader.id}
                      title="Test connection"
                      aria-label={formatInterfaceMessage(
                        "interface.test_connection_for_name_8d0baec5",
                        {
                          name: String(downloader.name ?? ""),
                        }
                      )}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.test_connection_for_name_8d0baec5",
                        {
                          name: String(downloader.name ?? ""),
                        }
                      )}
                      className="h-11 w-11 md:h-9 md:w-9"
                      data-testid={`button-test-downloader-${downloader.id}`}
                      data-i18n-title={"interface.test_connection_e0f3b6b7"}
                    >
                      <Activity className="h-4 w-4" />
                    </Button>
                    <Switch
                      checked={downloader.enabled}
                      onCheckedChange={(enabled) =>
                        toggleEnabledMutation.mutate({ id: downloader.id, enabled })
                      }
                      data-testid={`switch-downloader-enabled-${downloader.id}`}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleEdit(downloader)}
                      aria-label={formatInterfaceMessage("interface.edit_name_4688b082", {
                        name: String(downloader.name ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage("interface.edit_name_4688b082", {
                        name: String(downloader.name ?? ""),
                      })}
                      className="h-11 w-11 md:h-9 md:w-9"
                      data-testid={`button-edit-downloader-${downloader.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => deleteMutation.mutate(downloader.id)}
                      aria-label={formatInterfaceMessage("interface.delete_name_2617e173", {
                        name: String(downloader.name ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.delete_name_2617e173",
                        {
                          name: String(downloader.name ?? ""),
                        }
                      )}
                      className="h-11 w-11 md:h-9 md:w-9"
                      data-testid={`button-delete-downloader-${downloader.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {/* Row 2: type / protocol / status / priority */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="capitalize">
                    {downloaderTypes.find((type) => type.value === downloader.type)?.label ??
                      downloader.type}
                  </Badge>
                  <Badge
                    className={`text-xs border-none ${getDownloadTypeColor(isUsenetDownloader(downloader.type) ? "usenet" : "torrent")}`}
                  >
                    {isUsenetDownloader(downloader.type) ? (
                      <InterfaceText source={"interface.usenet_301f2fbf"} />
                    ) : (
                      <InterfaceText source={"interface.torrent_c9da8ee5"} />
                    )}
                  </Badge>
                  <Badge
                    variant={downloader.enabled ? "default" : "secondary"}
                    data-testid={`status-downloader-${downloader.id}`}
                  >
                    {downloader.enabled ? (
                      <>
                        <Check className="h-3 w-3 me-1" />
                        <InterfaceText source={"interface.enabled_9c86e43e"} />
                      </>
                    ) : (
                      <>
                        <X className="h-3 w-3 me-1" />
                        <InterfaceText source={"interface.disabled_bfce9925"} />
                      </>
                    )}
                  </Badge>
                  {downloader.type === "realdebrid" && (
                    <Badge variant={downloader.password ? "default" : "outline"}>
                      {downloader.password ? (
                        <InterfaceText source={"interface.account_linked_8167a275"} />
                      ) : (
                        <InterfaceText source={"interface.account_needs_linking_a2b9efe1"} />
                      )}
                    </Badge>
                  )}
                  <PriorityControl
                    id={downloader.id}
                    priority={downloader.priority}
                    onSave={(id, priority) => updatePriorityMutation.mutate({ id, priority })}
                  />
                </div>
                {/* Row 3: URL */}
                <p
                  className={cn(
                    "truncate text-sm text-muted-foreground",
                    !downloader.enabled && "opacity-60"
                  )}
                >
                  {downloader.type === "realdebrid" ? (
                    <InterfaceText
                      source={"interface.local_staging_value_6192ac0c"}
                      values={{
                        value: String((downloader.downloadPath || "not configured") ?? ""),
                      }}
                    />
                  ) : (
                    downloader.url
                  )}
                </p>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {!isUsenetDownloader(downloader.type) &&
                    downloader.type !== "realdebrid" &&
                    downloader.downloadPath && (
                      <Badge variant="outline">
                        <InterfaceText source={"interface.path_fef99604"} />{" "}
                        {downloader.downloadPath}
                      </Badge>
                    )}
                  {downloader.category && (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.category_43328c31"} /> {downloader.category}
                    </Badge>
                  )}
                  {downloader.username && (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.authenticated_3be63798"} />
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                <InterfaceText source={"interface.no_downloaders_configured_673ad26a"} />
              </CardTitle>
              <CardDescription>
                <InterfaceText source={"interface.without_an_enabled_downloader_qu_5d580fe9"} />
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleAdd} data-testid="button-add-downloader-empty">
                <InterfaceText source={"interface.add_downloader_54f092f3"} />
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setRealDebridAuth(null);
        }}
      >
        <DialogContent className="w-full md:max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editingDownloader ? (
                <InterfaceText source={"interface.edit_downloader_e193ae2c"} />
              ) : (
                <InterfaceText source={"interface.add_downloader_54f092f3"} />
              )}
            </DialogTitle>
            <DialogDescription>
              {isRealDebrid ? (
                <InterfaceText source={"interface.link_real_debrid_with_its_account_189ec9cb"} />
              ) : (
                <InterfaceText source={"interface.configure_a_torrent_or_usenet_clie_8fc3978c"} />
              )}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-4 overflow-hidden"
            >
              <div className="overflow-y-auto px-1 space-y-3 max-h-[calc(90vh-12rem)]">
                <p className="text-sm text-muted-foreground">
                  <InterfaceText source={"interface.fields_marked_are_required_3c9a5375"} />
                </p>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <RequiredFormLabel required>
                        <InterfaceText source={"interface.name_0fe07306"} />
                      </RequiredFormLabel>
                      <FormControl>
                        <Input
                          placeholder={(() => {
                            const typeLabel = downloaderTypes.find(
                              (type) => type.value === form.watch("type")
                            )?.label;
                            return typeLabel ?? t("interface.downloader_2ca21a32");
                          })()}
                          data-i18n-placeholder={(() => {
                            const typeLabel = downloaderTypes.find(
                              (type) => type.value === form.watch("type")
                            )?.label;
                            return typeLabel ?? t("interface.downloader_2ca21a32");
                          })()}
                          required
                          {...field}
                          data-testid="input-downloader-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <RequiredFormLabel required>
                        <InterfaceText source={"interface.type_d155d06d"} />
                      </RequiredFormLabel>
                      <Select
                        onValueChange={(nextType) => {
                          const previousType = field.value;
                          passwordsByType.current[previousType] = form.getValues("password") ?? "";
                          const useSsl = !!form.getValues("useSsl");
                          const currentPort = form.getValues("port");
                          const previousDefaultPort = getDefaultDownloaderPort(
                            previousType,
                            useSsl
                          );
                          const nextDefaultPort = getDefaultDownloaderPort(nextType, useSsl);

                          field.onChange(nextType);
                          form.setValue("password", passwordsByType.current[nextType] ?? "");

                          if (nextType === "realdebrid") {
                            form.setValue("url", "https://api.real-debrid.com/rest/1.0");
                            form.setValue("port", undefined);
                            form.setValue("useSsl", true);
                            form.setValue("urlPath", "");
                            form.setValue("username", "");
                            form.setValue("password", "");
                            form.setValue("allowInsecureLan", false);
                            form.setValue("category", "Questarr");
                          } else if (previousType === "realdebrid") {
                            form.setValue("url", "");
                            form.setValue("useSsl", false);
                          }

                          if (
                            nextDefaultPort !== undefined &&
                            (currentPort == null || currentPort === previousDefaultPort)
                          ) {
                            form.setValue("port", nextDefaultPort);
                          }

                          // Only SABnzbd reads this flag. Clear it when
                          // switching away from SABnzbd so it can't
                          // silently carry a stale "true" into a saved
                          // record for another downloader type, or
                          // reappear pre-checked if the user switches back
                          // to SABnzbd without re-confirming it.
                          if (
                            nextType !== "sabnzbd" &&
                            form.getValues("allowSelfSignedCertificate")
                          ) {
                            form.setValue("allowSelfSignedCertificate", false);
                          }
                        }}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger aria-required="true" data-testid="select-downloader-type">
                            <SelectValue
                              placeholder="Select client type"
                              data-i18n-placeholder={"interface.select_client_type_05c77780"}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {downloaderTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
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
                  name="url"
                  render={({ field }) => (
                    <FormItem className={cn(isRealDebrid && "hidden")}>
                      <RequiredFormLabel required={!isRealDebrid}>
                        <InterfaceText source={"interface.host_302af18f"} />
                      </RequiredFormLabel>
                      <FormControl>
                        <Input
                          placeholder="http://localhost or https://192.168.1.100"
                          data-i18n-placeholder={"http://localhost or https://192.168.1.100"}
                          required={!isRealDebrid}
                          {...field}
                          data-testid="input-downloader-url"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <>
                  <FormField
                    control={form.control}
                    name="port"
                    render={({ field }) => (
                      <FormItem className={cn(isRealDebrid && "hidden")}>
                        <FormLabel>
                          <InterfaceText source={"interface.port_e2c53cc6"} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder={getDownloaderPortPlaceholder(
                              form.watch("type"),
                              !!form.watch("useSsl")
                            )}
                            data-i18n-placeholder={getDownloaderPortPlaceholder(
                              form.watch("type"),
                              !!form.watch("useSsl")
                            )}
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => field.onChange(parseIntegerInput(e.target.value))}
                            data-testid="input-downloader-port"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="useSsl"
                    render={({ field }) => (
                      <FormItem
                        className={cn(
                          "flex flex-row items-center justify-between rounded-lg border p-2",
                          isRealDebrid && "hidden"
                        )}
                      >
                        <div className="space-y-0">
                          <FormLabel className="text-sm">
                            <InterfaceText source={"interface.use_ssl_9cb78972"} />
                          </FormLabel>
                          <FormDescription className="text-xs">
                            {form.watch("type") === "qbittorrent" ? (
                              <InterfaceText
                                source={"interface.see_options_web_ui_use_https_inste_fbb4feea"}
                              />
                            ) : form.watch("type") === "transmission" ? (
                              <InterfaceText source="interface.enable_https_see_settings_web_in_t_bb284471" />
                            ) : form.watch("type") === "synology" ? (
                              <InterfaceText source="interface.dsm_7_commonly_uses_https_on_port_ce0f5781" />
                            ) : form.watch("type") === "sabnzbd" ? (
                              <InterfaceText source="interface.enable_https_in_sabnzbd_config_gen_ea9a1ef1" />
                            ) : form.watch("type") === "nzbget" ? (
                              <InterfaceText source="interface.enable_https_in_nzbget_settings_se_a13e0e06" />
                            ) : (
                              <InterfaceText source="interface.enable_https_7d7e94a3" />
                            )}
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={!!field.value}
                            onCheckedChange={(checked) => {
                              const nextUseSsl = !!checked;
                              const type = form.getValues("type");
                              const currentPort = form.getValues("port");
                              const previousDefaultPort = getDefaultDownloaderPort(
                                type,
                                !nextUseSsl
                              );
                              const nextDefaultPort = getDefaultDownloaderPort(type, nextUseSsl);

                              field.onChange(checked);

                              if (
                                nextDefaultPort !== undefined &&
                                (currentPort == null || currentPort === previousDefaultPort)
                              ) {
                                form.setValue("port", nextDefaultPort);
                              }

                              // Enabling SSL makes the insecure-LAN opt-in irrelevant — clear it
                              // so it can't carry a stale true into a saved record.
                              if (nextUseSsl) {
                                form.setValue("allowInsecureLan", false);
                              }
                            }}
                            data-testid="checkbox-downloader-usessl"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  {form.watch("type") === "sabnzbd" && (
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.tls_certificate_checks_stay_enable_54c0df6e"}
                      />
                      <code>
                        <InterfaceText source={"interface.node_extra_ca_certs_f02c9fd9"} />
                      </code>
                      .
                    </p>
                  )}
                  {!form.watch("useSsl") && (
                    <FormField
                      control={form.control}
                      name="allowInsecureLan"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border border-amber-600/50 bg-amber-950/20 p-2">
                          <div className="space-y-0">
                            <FormLabel className="text-sm text-amber-400">
                              <InterfaceText source={"interface.allow_insecure_lan_207bc3af"} />
                            </FormLabel>
                            <FormDescription className="text-xs">
                              <InterfaceText
                                source={"interface.permits_sending_passwords_and_api_045a78d1"}
                              />
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={(checked) => field.onChange(!!checked)}
                              data-testid="checkbox-downloader-allow-insecure-lan"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}
                </>
                <FormField
                  control={form.control}
                  name="urlPath"
                  render={({ field }) => (
                    <FormItem className={cn(isRealDebrid && "hidden")}>
                      <FormLabel>
                        <InterfaceText source={"interface.url_path_optional_140f1904"} />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={
                            form.watch("type") === "rtorrent"
                              ? "RPC2"
                              : form.watch("type") === "sabnzbd"
                                ? "sabnzbd"
                                : form.watch("type") === "synology"
                                  ? "downloadstation"
                                  : ""
                          }
                          data-i18n-placeholder={
                            form.watch("type") === "rtorrent"
                              ? "RPC2"
                              : form.watch("type") === "sabnzbd"
                                ? "sabnzbd"
                                : form.watch("type") === "synology"
                                  ? "downloadstation"
                                  : ""
                          }
                          {...field}
                          value={field.value || ""}
                          data-testid="input-downloader-urlpath"
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        <InterfaceText
                          source={"interface.base_path_or_endpoint_e_g_sabnzbd_ea18d9b8"}
                        />
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem className={cn((isRealDebrid || isQBittorrentApiKeyAuth) && "hidden")}>
                      <RequiredFormLabel
                        required={
                          form.watch("type") === "sabnzbd" || form.watch("type") === "synology"
                        }
                      >
                        {form.watch("type") === "sabnzbd" ? (
                          <InterfaceText source={"interface.api_key_4ef4c78c"} />
                        ) : form.watch("type") === "qbittorrent" ||
                          form.watch("type") === "transmission" ||
                          form.watch("type") === "nzbget" ||
                          form.watch("type") === "synology" ? (
                          <InterfaceText source="interface.username_1c08d4d9" />
                        ) : (
                          <InterfaceText source="interface.username_optional_4da1faf4" />
                        )}
                      </RequiredFormLabel>
                      <FormControl>
                        <Input
                          placeholder={
                            form.watch("type") === "sabnzbd"
                              ? "Enter SABnzbd API key"
                              : "Enter username"
                          }
                          data-i18n-placeholder={
                            form.watch("type") === "sabnzbd"
                              ? "Enter SABnzbd API key"
                              : "Enter username"
                          }
                          required={
                            form.watch("type") === "sabnzbd" || form.watch("type") === "synology"
                          }
                          {...field}
                          value={field.value || ""}
                          data-testid="input-downloader-username"
                        />
                      </FormControl>
                      {form.watch("type") === "sabnzbd" && (
                        <FormDescription className="text-xs">
                          <InterfaceText
                            source={"interface.required_found_in_sabnzbd_config_g_6a36c1a0"}
                          />
                        </FormDescription>
                      )}
                      {(form.watch("type") === "qbittorrent" ||
                        form.watch("type") === "transmission" ||
                        form.watch("type") === "nzbget" ||
                        form.watch("type") === "synology") && (
                        <FormDescription className="text-xs">
                          {form.watch("type") === "synology" ? (
                            <InterfaceText source={"interface.required_for_dsm_login_78ac837c"} />
                          ) : (
                            <InterfaceText
                              source={"interface.only_required_if_this_client_s_web_d0b57524"}
                            />
                          )}
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className={cn(isRealDebrid && "hidden")}>
                      <RequiredFormLabel
                        required={
                          form.watch("type") === "synology" ||
                          form.watch("type") === "qbittorrent" ||
                          form.watch("type") === "transmission" ||
                          form.watch("type") === "nzbget" ||
                          form.watch("type") === "torbox" ||
                          form.watch("type") === "alldebrid"
                        }
                      >
                        {form.watch("type") === "qbittorrent" ||
                        form.watch("type") === "transmission" ||
                        form.watch("type") === "nzbget" ||
                        form.watch("type") === "synology" ||
                        form.watch("type") === "torbox" ||
                        form.watch("type") === "alldebrid" ? (
                          <InterfaceText
                            source={
                              (form.watch("type") === "qbittorrent" && isQBittorrentApiKeyAuth) ||
                              form.watch("type") === "torbox" ||
                              form.watch("type") === "alldebrid"
                                ? "interface.api_key_4ef4c78c"
                                : "interface.password_2cc30838"
                            }
                          />
                        ) : (
                          <InterfaceText source={"interface.password_optional_0b81cb3f"} />
                        )}
                      </RequiredFormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder={
                            form.watch("type") === "qbittorrent" && isQBittorrentApiKeyAuth
                              ? "Enter qBittorrent API key"
                              : "Enter password"
                          }
                          {...field}
                          value={field.value || ""}
                          data-testid="input-downloader-password"
                          data-i18n-placeholder={"interface.enter_password_e283cfbe"}
                        />
                      </FormControl>
                      {(form.watch("type") === "qbittorrent" ||
                        form.watch("type") === "transmission" ||
                        form.watch("type") === "nzbget" ||
                        form.watch("type") === "synology") && (
                        <FormDescription className="text-xs">
                          {form.watch("type") === "qbittorrent" && isQBittorrentApiKeyAuth ? (
                            <InterfaceText
                              source={"interface.requires_qbittorrent_5_2_0_web_api_2_dec750e2"}
                            />
                          ) : form.watch("type") === "synology" ? (
                            <InterfaceText source={"interface.required_for_dsm_login_78ac837c"} />
                          ) : (
                            <InterfaceText
                              source={"interface.only_required_if_this_client_s_web_d0b57524"}
                            />
                          )}
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {canUseHosterCaps && (
                  <HosterCapsEditor
                    caps={hosterCaps}
                    onChange={(caps) => {
                      const settings = parseJsonObject(form.getValues("settings"));
                      form.setValue("settings", JSON.stringify({ ...settings, hosterCaps: caps }), {
                        shouldDirty: true,
                      });
                    }}
                  />
                )}
                {!isUsenetDownloader(form.watch("type")) && (
                  <FormField
                    control={form.control}
                    name="downloadPath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {isRealDebrid ? (
                            <InterfaceText
                              source={"interface.questarrng_local_staging_path_requ_dc8b7c54"}
                            />
                          ) : (
                            <InterfaceText source="interface.download_path_optional_b80c57e3" />
                          )}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder={
                              form.watch("type") === "synology"
                                ? "video/downloads"
                                : "/home/downloads/games"
                            }
                            data-i18n-placeholder={
                              form.watch("type") === "synology"
                                ? "video/downloads"
                                : "/home/downloads/games"
                            }
                            required={isRealDebrid}
                            {...field}
                            value={field.value || ""}
                            data-testid="input-downloader-path"
                          />
                        </FormControl>
                        {isRealDebrid ? (
                          <FormDescription className="text-xs">
                            <InterfaceText
                              source={"interface.this_path_is_on_the_questarrng_ser_977b88c6"}
                            />
                          </FormDescription>
                        ) : form.watch("type") === "synology" ? (
                          <FormDescription className="text-xs">
                            <InterfaceText
                              source={"interface.use_a_shared_folder_relative_desti_694f54a7"}
                            />{" "}
                            <code>
                              <InterfaceText source={"interface.video_downloads_142a22c2"} />
                            </code>
                            <InterfaceText source={"interface.avoid_absolute_bd93d86c"} />{" "}
                            <code>
                              <InterfaceText source={"interface.volume1_8e867f5a"} />
                            </code>{" "}
                            <InterfaceText source={"interface.paths_c0dbafa3"} />
                          </FormDescription>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                {isRealDebrid && (
                  <div className="space-y-3 rounded-lg border border-sky-800 bg-sky-950/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">
                          <InterfaceText source={"interface.real_debrid_account_9f50473d"} />
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isRealDebridConnected ? (
                            <InterfaceText
                              source={"interface.connected_account_credentials_are_6ce79549"}
                            />
                          ) : (
                            <InterfaceText
                              source={"interface.authorize_questarrng_through_real_9643c6ad"}
                            />
                          )}
                        </p>
                      </div>
                      {editingDownloader && (
                        <Button
                          type="button"
                          variant={isRealDebridConnected ? "outline" : "default"}
                          size="sm"
                          onClick={() => startRealDebridAuthMutation.mutate(editingDownloader.id)}
                          disabled={startRealDebridAuthMutation.isPending || !!realDebridAuth}
                        >
                          {startRealDebridAuthMutation.isPending ? (
                            <Loader2 className="me-2 h-4 w-4 animate-spin" />
                          ) : (
                            <ExternalLink className="me-2 h-4 w-4" />
                          )}
                          {isRealDebridConnected ? (
                            <InterfaceText source={"interface.reconnect_cf289b06"} />
                          ) : (
                            <InterfaceText source={"interface.connect_account_36d5a5ce"} />
                          )}
                        </Button>
                      )}
                    </div>
                    {!editingDownloader && (
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.save_this_downloader_first_then_op_321d8bbe"}
                        />
                      </p>
                    )}
                    {activeRealDebridAuth && (
                      <div className="space-y-2 rounded-md bg-background/70 p-3 text-sm">
                        <p>
                          <InterfaceText
                            source={"interface.open_real_debrid_and_enter_this_on_cdb7aed0"}
                          />
                        </p>
                        <p className="font-mono text-lg font-bold tracking-widest">
                          {activeRealDebridAuth.userCode}
                        </p>
                        <a
                          className="inline-flex items-center gap-1 text-sky-300 underline"
                          href={activeRealDebridAuth.verificationUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <InterfaceText source={"interface.open_device_authorization_2612dcf4"} />
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText
                            source={"interface.questarrng_checks_for_approval_aut_81679279"}
                          />
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setRealDebridAuth(null)}
                        >
                          <InterfaceText source={"interface.cancel_account_linking_19879ef8"} />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem className={cn(isRealDebrid && "hidden")}>
                      <FormLabel>
                        <InterfaceText source={"interface.category_afb3e591"} />
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="games"
                          {...field}
                          value={field.value || ""}
                          data-testid="input-downloader-category"
                          data-i18n-placeholder={"interface.games_ce3e2b9c"}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        {form.watch("type") === "qbittorrent" ? (
                          <InterfaceText
                            source={"interface.adding_a_category_avoids_conflicts_8e6333d5"}
                          />
                        ) : form.watch("type") === "transmission" ? (
                          <InterfaceText source="interface.creates_a_subdirectory_in_the_outp_ebed8330" />
                        ) : form.watch("type") === "synology" ? (
                          <InterfaceText source="interface.optional_questarr_label_only_synol_bff73441" />
                        ) : form.watch("type") === "sabnzbd" || form.watch("type") === "nzbget" ? (
                          <InterfaceText source="interface.category_for_nzbs_in_downloader_pa_c8ccd9ee" />
                        ) : (
                          <InterfaceText source="interface.label_for_downloads_in_downloader_bd4d188d" />
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {(form.watch("type") === "sabnzbd" || form.watch("type") === "nzbget") && (
                  <ArchivePasswordField form={form} />
                )}
                {form.watch("type") === "qbittorrent" && (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2">
                    <div className="space-y-0.5">
                      <FormLabel className="text-sm">
                        <InterfaceText source={"interface.use_bearer_api_key_ed2d6926"} />
                      </FormLabel>
                      <FormDescription className="text-xs">
                        <InterfaceText
                          source={"interface.for_qbittorrent_5_2_0_web_api_2_14_1_f59cbb0f"}
                        />
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Checkbox
                        checked={isQBittorrentApiKeyAuth}
                        onCheckedChange={(checked) => {
                          const nextMode = checked ? "api_key" : "session";
                          form.setValue(
                            "settings",
                            setQBittorrentAuthMode(form.getValues("settings"), nextMode),
                            { shouldDirty: true }
                          );
                        }}
                        data-testid="checkbox-qbittorrent-api-key-auth"
                      />
                    </FormControl>
                  </FormItem>
                )}
                {form.watch("type") === "qbittorrent" && (
                  <FormField
                    control={form.control}
                    name="addStopped"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          <InterfaceText source={"interface.initial_state_02337fba"} />
                        </FormLabel>
                        <Select
                          onValueChange={(value) => {
                            if (value === "stopped") {
                              field.onChange(true);
                              // Store "stopped" in settings
                              const currentSettings = form.getValues("settings") || "{}";
                              const settings = JSON.parse(currentSettings);
                              settings.initialState = "stopped";
                              form.setValue("settings", JSON.stringify(settings));
                            } else if (value === "force-started") {
                              field.onChange(false);
                              // Store "force-started" in settings
                              const currentSettings = form.getValues("settings") || "{}";
                              const settings = JSON.parse(currentSettings);
                              settings.initialState = "force-started";
                              form.setValue("settings", JSON.stringify(settings));
                            } else {
                              // "started" - default
                              field.onChange(false);
                              // Remove initialState from settings
                              const currentSettings = form.getValues("settings") || "{}";
                              const settings = JSON.parse(currentSettings);
                              delete settings.initialState;
                              form.setValue("settings", JSON.stringify(settings));
                            }
                          }}
                          value={(() => {
                            try {
                              const settings = JSON.parse(form.watch("settings") || "{}");
                              return settings.initialState || (field.value ? "stopped" : "started");
                            } catch {
                              return field.value ? "stopped" : "started";
                            }
                          })()}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-initial-state">
                              <SelectValue
                                placeholder="Select initial state"
                                data-i18n-placeholder={"interface.select_initial_state_aa1f67c0"}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="started">
                              <InterfaceText source={"interface.started_97b5823e"} />
                            </SelectItem>
                            <SelectItem value="force-started">
                              <InterfaceText source={"interface.force_started_226501c1"} />
                            </SelectItem>
                            <SelectItem value="stopped">
                              <InterfaceText source={"interface.stopped_863f19ee"} />
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription className="text-xs">
                          <InterfaceText
                            source={"interface.forced_downloads_do_not_abide_by_s_7e1fbb4f"}
                          />
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        <InterfaceText source={"interface.priority_e68d9f29"} />
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="100"
                          {...field}
                          onChange={(e) => field.onChange(parsePriorityInput(e.target.value, 1))}
                          data-testid="input-downloader-priority"
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        <InterfaceText
                          source={"interface.lower_higher_priority_auto_fallbac_a20794d2"}
                        />
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {(form.watch("type") === "rtorrent" || form.watch("type") === "transmission") && (
                  <div className="space-y-2 rounded-lg border p-3 bg-muted/30">
                    <h3 className="text-sm font-semibold mb-2">
                      <InterfaceText source={"interface.advanced_settings_ec0c41ac"} />
                    </h3>
                    {form.watch("type") === "transmission" && (
                      <FormField
                        control={form.control}
                        name="useSsl"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2 bg-background">
                            <div className="space-y-0">
                              <FormLabel className="text-sm">
                                <InterfaceText source={"interface.use_ssl_9cb78972"} />
                              </FormLabel>
                              <FormDescription className="text-xs">
                                <InterfaceText
                                  source={"interface.enable_https_see_settings_web_in_t_bb284471"}
                                />
                              </FormDescription>
                            </div>
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-downloader-usessl"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    )}
                    {form.watch("type") === "rtorrent" && (
                      <>
                        <FormField
                          control={form.control}
                          name="addStopped"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2 bg-background">
                              <div className="space-y-0">
                                <FormLabel className="text-sm">
                                  <InterfaceText source={"interface.add_stopped_ebc4769d"} />
                                </FormLabel>
                                <FormDescription className="text-xs">
                                  <InterfaceText
                                    source={"interface.add_downloads_in_paused_state_4470db67"}
                                  />
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Checkbox
                                  checked={!!field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="checkbox-downloader-addstopped"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="removeCompleted"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2 bg-background">
                              <div className="space-y-0">
                                <FormLabel className="text-sm">
                                  <InterfaceText source={"interface.remove_completed_98c24ac0"} />
                                </FormLabel>
                                <FormDescription className="text-xs">
                                  <InterfaceText
                                    source={"interface.remove_downloads_from_downloader_a_73a6f025"}
                                  />
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Checkbox
                                  checked={!!field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="checkbox-downloader-removecompleted"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="postImportCategory"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                <InterfaceText
                                  source={"interface.post_import_category_optional_a2865b00"}
                                />
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="completed-games"
                                  {...field}
                                  value={field.value || ""}
                                  data-testid="input-downloader-postimportcategory"
                                  data-i18n-placeholder={"interface.completed_games_9808e144"}
                                />
                              </FormControl>
                              <FormDescription className="text-xs">
                                <InterfaceText
                                  source={"interface.category_after_download_completes_77124ff5"}
                                />
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  <InterfaceText source={"interface.cancel_35afca3b"} />
                </Button>
                {!isRealDebrid ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      if (
                        editingDownloader &&
                        form.getValues("password") === editingDownloader.password
                      ) {
                        testConnectionMutation.mutate({ id: editingDownloader.id });
                        return;
                      }
                      const isValid = await form.trigger();
                      if (!isValid) return;
                      testConnectionMutation.mutate({ formData: form.getValues() });
                    }}
                    disabled={testingDownloaderId !== null}
                    data-testid="button-test-connection-dialog"
                  >
                    <Activity className="h-4 w-4 me-2" />
                    {testingDownloaderId === "new" ? (
                      <InterfaceText source={"interface.testing_e29ac0e7"} />
                    ) : (
                      <InterfaceText source={"interface.test_connection_bd264e97"} />
                    )}
                  </Button>
                ) : editingDownloader && isRealDebridConnected ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => testConnectionMutation.mutate({ id: editingDownloader.id })}
                    disabled={testingDownloaderId !== null}
                  >
                    <Activity className="h-4 w-4 me-2" />
                    {testingDownloaderId === editingDownloader.id ? (
                      <InterfaceText source={"interface.testing_e29ac0e7"} />
                    ) : (
                      <InterfaceText source={"interface.test_connection_bd264e97"} />
                    )}
                  </Button>
                ) : null}
                <Button
                  type="submit"
                  disabled={addMutation.isPending || updateMutation.isPending}
                  data-testid="button-save-downloader"
                >
                  {addMutation.isPending || updateMutation.isPending ? (
                    <InterfaceText source="interface.saving_1ee0c88f" />
                  ) : editingDownloader ? (
                    <InterfaceText source="interface.update_6e230e94" />
                  ) : (
                    <InterfaceText source="interface.add_9dc3aa14" />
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
