import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { ServiceMessageError } from "@shared/service-messages";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import type { ServiceMessageResult } from "@shared/service-messages";
import { isSameProwlarrUrl } from "@shared/prowlarr-url";
import { useCallback, useMemo, useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiFetch, throwIfResNotOk, queryClient, clearSearchCache } from "@/lib/queryClient";
import { refreshIndexerQueries } from "@/lib/indexers-cache";
import { asZodType, cn, compareEnabledPriorityName } from "@/lib/utils";
import {
  getInterfaceCollator,
  useInterfaceLanguage,
  formatInterfaceMessage,
} from "@/lib/interface-locale";
import { ApiErrorDetailText } from "@/components/ApiErrorDetailText";
import { Plus, Edit, Trash2, Check, X, Activity, RefreshCw } from "lucide-react";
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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertIndexerSchema, type Indexer, type InsertIndexer } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import PageHeader from "@/components/PageHeader";
import { PriorityInput } from "@/components/PriorityInput";
import { InterfaceText } from "@/components/InterfaceText";

// Standard Newznab/Torznab gaming categories offered when syncing from
// Prowlarr, since no single indexer's caps apply to the whole batch.
const PROWLARR_SYNC_CATEGORIES: MultiSelectOption[] = [
  { value: "1000", label: "Console" },
  { value: "1010", label: "Console > NDS" },
  { value: "1020", label: "Console > PSP" },
  { value: "1030", label: "Console > Wii" },
  { value: "1040", label: "Console > Xbox" },
  { value: "1050", label: "Console > Xbox 360" },
  { value: "1080", label: "Console > PS3" },
  { value: "1110", label: "Console > 3DS" },
  { value: "1120", label: "Console > PS Vita" },
  { value: "1130", label: "Console > Wii U" },
  { value: "1140", label: "Console > Xbox One" },
  { value: "1180", label: "Console > PS4" },
  { value: "4000", label: "PC" },
  { value: "4050", label: "PC > Games" },
];

// Marker the server sends instead of the saved Prowlarr API key; sending it
// back means "use the saved key" (only accepted for the saved URL).
const SAVED_KEY_PLACEHOLDER = "********";

interface SavedProwlarrSettings {
  url: string;
  apiKey: string;
  allowInsecureLan: boolean;
  priority: number | null;
  categories: string[];
}

function isPlainHttpUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  // The server assumes http:// when no scheme is given.
  return trimmed !== "" && !trimmed.startsWith("https://");
}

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

export default function IndexersPage() {
  const { language: interfaceLanguage, t, languageFor, directionFor } = useInterfaceLanguage();
  const nameCollator = useMemo(() => getInterfaceCollator(interfaceLanguage), [interfaceLanguage]);
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isProwlarrDialogOpen, setIsProwlarrDialogOpen] = useState(false);
  const [prowlarrUrl, setProwlarrUrl] = useState("");
  const [prowlarrApiKey, setProwlarrApiKey] = useState("");
  const [prowlarrInsecureLan, setProwlarrInsecureLan] = useState(false);
  // Set once the user toggles the box: from then on its state is a decision
  // to apply, including unticking to revoke an earlier opt-in.
  const [prowlarrInsecureLanTouched, setProwlarrInsecureLanTouched] = useState(false);
  const [prowlarrPriority, setProwlarrPriority] = useState("");
  const [prowlarrCategories, setProwlarrCategories] = useState<string[]>([]);
  const prowlarrNeedsInsecureLan = isPlainHttpUrl(prowlarrUrl) && !prowlarrInsecureLan;
  const prowlarrPriorityValue =
    prowlarrPriority.trim() === "" ? undefined : Number(prowlarrPriority);
  const prowlarrPriorityInvalid =
    prowlarrPriorityValue !== undefined &&
    (!Number.isInteger(prowlarrPriorityValue) ||
      prowlarrPriorityValue < 1 ||
      prowlarrPriorityValue > 100);
  const [editingIndexer, setEditingIndexer] = useState<Indexer | null>(null);
  const [testingIndexerId, setTestingIndexerId] = useState<string | null>(null);
  const [availableCategories, setAvailableCategories] = useState<MultiSelectOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoriesSource, setCategoriesSource] = useState<"discovered" | "fallback" | null>(null);
  const [diagnosingProwlarr, setDiagnosingProwlarr] = useState(false);
  const [prowlarrDiagnostics, setProwlarrDiagnostics] = useState<{
    management: {
      success: boolean;
      status?: number;
      version?: string;
      error?: string;
      errorSource?: string | null;
    };
    indexers: {
      id: number;
      name: string;
      success: boolean;
      status?: number;
      error?: string;
      errorSource?: string | null;
      layer: "indexer-feed";
    }[];
  } | null>(null);

  const { data: indexers = [], isLoading } = useQuery<Indexer[]>({
    queryKey: ["/api/indexers"],
  });

  const { data: savedProwlarrSettings } = useQuery<SavedProwlarrSettings | null>({
    queryKey: ["/api/indexers/prowlarr/settings"],
    enabled: isProwlarrDialogOpen,
  });
  const [prowlarrPrefilled, setProwlarrPrefilled] = useState(false);

  // Prefill the dialog once per opening with the last successful sync, so
  // later refetches never overwrite what the user is typing. Any edit made
  // before the saved settings arrive also counts as "done": the user's input
  // wins over a slow response.
  useEffect(() => {
    if (!isProwlarrDialogOpen) {
      setProwlarrPrefilled(false);
      setProwlarrInsecureLanTouched(false);
      return;
    }
    if (prowlarrPrefilled || !savedProwlarrSettings) return;
    setProwlarrUrl(savedProwlarrSettings.url);
    setProwlarrApiKey(savedProwlarrSettings.apiKey);
    setProwlarrInsecureLan(savedProwlarrSettings.allowInsecureLan);
    setProwlarrPriority(
      savedProwlarrSettings.priority === null ? "" : String(savedProwlarrSettings.priority)
    );
    setProwlarrCategories(savedProwlarrSettings.categories);
    setProwlarrPrefilled(true);
  }, [isProwlarrDialogOpen, prowlarrPrefilled, savedProwlarrSettings]);

  const handleProwlarrUrlChange = useCallback(
    (value: string) => {
      setProwlarrPrefilled(true);
      setProwlarrUrl(value);
      // The saved key is only valid for the saved URL; ask for it again elsewhere.
      if (
        prowlarrApiKey === SAVED_KEY_PLACEHOLDER &&
        !isSameProwlarrUrl(savedProwlarrSettings?.url, value)
      ) {
        setProwlarrApiKey("");
      }
    },
    [prowlarrApiKey, savedProwlarrSettings]
  );

  const sortedIndexers = useMemo(() => {
    return [...indexers].sort((a, b) => compareEnabledPriorityName(a, b, nameCollator));
  }, [indexers, nameCollator]);

  const diagnoseProwlarr = async () => {
    setDiagnosingProwlarr(true);
    setProwlarrDiagnostics(null);
    try {
      const response = await apiFetch("/api/indexers/prowlarr/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: prowlarrUrl,
          apiKey: prowlarrApiKey,
          allowInsecureLan: prowlarrInsecureLan,
        }),
      });
      await throwIfResNotOk(response);
      const result = await response.json();
      setProwlarrDiagnostics(result);
    } catch (error) {
      toast({
        title: "Prowlarr diagnostics failed",
        description:
          error instanceof Error ? (
            <ApiErrorDescription error={error} />
          ) : (
            "Could not diagnose Prowlarr."
          ),
        variant: "destructive",
      });
    } finally {
      setDiagnosingProwlarr(false);
    }
  };

  const syncProwlarrMutation = useMutation({
    mutationFn: async () => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch("/api/indexers/prowlarr/sync", {
        method: "POST",
        headers,
        body: JSON.stringify({
          url: prowlarrUrl,
          apiKey: prowlarrApiKey,
          // A box left untouched and unticked keeps each indexer's own setting;
          // ticking opts in, and unticking it revokes the opt-in.
          ...(prowlarrInsecureLan || prowlarrInsecureLanTouched
            ? { allowInsecureLan: prowlarrInsecureLan }
            : {}),
          ...(prowlarrPriorityValue === undefined ? {} : { priority: prowlarrPriorityValue }),
          ...(prowlarrCategories.length > 0 ? { categories: prowlarrCategories } : {}),
        }),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: (data) => {
      clearSearchCache();
      setIsProwlarrDialogOpen(false);
      setProwlarrDiagnostics(null);
      toast({
        title: "Sync successful",
        description: (
          <InterfaceText
            source="server.synced_indexers_from_prowlarr_added_added_update_a5975d7a"
            values={{ added: data.results.added, updated: data.results.updated }}
          />
        ),
      });
    },
    onSettled: async () => {
      // A failed sync can still persist HTTP consent revocation locally.
      await Promise.all([
        refreshIndexerQueries(queryClient),
        queryClient.invalidateQueries({ queryKey: ["/api/indexers/prowlarr/settings"] }),
      ]);
    },
    onError: (error) => {
      toast({
        title: "Sync failed",
        description: (
          <ApiErrorDescription error={error} fallbackSource="interface.unknown_error_ce512b43" />
        ),
        variant: "destructive",
      });
    },
  });

  const addMutation = useMutation({
    mutationFn: async (data: InsertIndexer) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch("/api/indexers", {
        method: "POST",
        headers,
        body: JSON.stringify(data),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      void refreshIndexerQueries(queryClient);
      clearSearchCache();
      setIsDialogOpen(false);
      setEditingIndexer(null);
      toast({ title: "Indexer added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add indexer", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertIndexer> }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/indexers/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(data),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      void refreshIndexerQueries(queryClient);
      clearSearchCache();
      setIsDialogOpen(false);
      setEditingIndexer(null);
      toast({ title: "Indexer updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update indexer", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiFetch(`/api/indexers/${id}`, {
        method: "DELETE",
      });
      await throwIfResNotOk(response);
    },
    onSuccess: () => {
      void refreshIndexerQueries(queryClient);
      clearSearchCache();
      toast({ title: "Indexer deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete indexer", variant: "destructive" });
    },
  });

  const toggleEnabledMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/indexers/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ enabled }),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      void refreshIndexerQueries(queryClient);
      clearSearchCache();
    },
  });

  const updatePriorityMutation = useMutation({
    mutationFn: async ({ id, priority }: { id: string; priority: number }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const response = await apiFetch(`/api/indexers/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ priority }),
      });
      await throwIfResNotOk(response);
      return response.json();
    },
    onSuccess: () => {
      void refreshIndexerQueries(queryClient);
      clearSearchCache();
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (data: { id?: string; formData?: InsertIndexer }) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (data.id) {
        // Test existing indexer by ID
        const response = await apiFetch(`/api/indexers/${data.id}/test`, {
          method: "POST",
          headers,
        });
        await throwIfResNotOk(response);
        return response.json() as Promise<ServiceMessageResult>;
      } else if (data.formData) {
        // Test with form data (new indexer)
        const response = await apiFetch(`/api/indexers/test`, {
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
      setTestingIndexerId(data.id || "new");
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
      setTestingIndexerId(null);
    },
  });

  const form = useForm<InsertIndexer>({
    resolver: zodResolver(asZodType<InsertIndexer>(insertIndexerSchema)),
    defaultValues: {
      name: "",
      url: "",
      apiKey: "",
      enabled: true,
      priority: 1,
      categories: [],
      rssEnabled: true,
      autoSearchEnabled: true,
      allowInsecureLan: false,
    },
  });

  const onSubmit = (formData: InsertIndexer) => {
    const data =
      formData.protocol === "json-catalog"
        ? { ...formData, apiKey: "", allowInsecureLan: false, categories: [] }
        : formData;
    if (editingIndexer) {
      updateMutation.mutate({ id: editingIndexer.id, data });
    } else {
      addMutation.mutate(data);
    }
  };

  const fetchCategories = async (indexerId: string) => {
    setLoadingCategories(true);
    setCategoriesSource(null);
    try {
      const response = await apiFetch(`/api/indexers/${indexerId}/categories`);
      if (response.ok) {
        const categories = (await response.json()) as { id: string; name: string }[];
        setCategoriesSource(
          response.headers?.get("X-Questarr-Category-Source") === "fallback"
            ? "fallback"
            : "discovered"
        );
        setAvailableCategories(
          categories.map((cat) => ({
            label: `${cat.name} (${cat.id})`,
            value: cat.id,
          }))
        );
      } else {
        setCategoriesSource(null);
        toast({
          title: "Failed to fetch categories",
          description: "Using manual input instead",
          variant: "destructive",
        });
        setAvailableCategories([]);
      }
    } catch (error) {
      setCategoriesSource(null);
      console.error("Error fetching categories:", error);
      toast({
        title: "Failed to fetch categories",
        description: "Using manual input instead",
        variant: "destructive",
      });
      setAvailableCategories([]);
    } finally {
      setLoadingCategories(false);
    }
  };

  const handleEdit = (indexer: Indexer) => {
    setEditingIndexer(indexer);
    form.reset({
      name: indexer.name,
      protocol: indexer.protocol || "torznab",
      url: indexer.url,
      apiKey: indexer.apiKey,
      enabled: indexer.enabled,
      priority: indexer.priority,
      categories: indexer.categories || [],
      rssEnabled: indexer.rssEnabled,
      autoSearchEnabled: indexer.autoSearchEnabled,
      allowInsecureLan: indexer.allowInsecureLan ?? false,
    });
    setIsDialogOpen(true);
    // Fetch available categories from the indexer
    void fetchCategories(indexer.id);
  };

  const handleAdd = () => {
    setEditingIndexer(null);
    form.reset({
      name: "",
      protocol: "torznab",
      url: "",
      apiKey: "",
      enabled: true,
      priority: 1,
      categories: [],
      rssEnabled: true,
      autoSearchEnabled: true,
      allowInsecureLan: false,
    });
    setAvailableCategories([]);
    setCategoriesSource(null);
    setIsDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="h-full overflow-auto p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Skeleton className="h-10 sm:h-9 sm:w-36" />
            <Skeleton className="h-10 sm:h-9 sm:w-32" />
          </div>
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="mb-4 rounded-lg border bg-card p-4 sm:p-6">
            <div className="flex justify-between items-start gap-3">
              <div className="space-y-2 flex-1">
                <Skeleton className="h-5 w-40" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-16" />
                </div>
              </div>
              <div className="flex gap-1.5">
                <Skeleton className="h-9 w-9" />
                <Skeleton className="h-9 w-9" />
                <Skeleton className="h-9 w-9" />
                <Skeleton className="h-9 w-9" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4 sm:p-6">
      <PageHeader
        title="Indexers"
        data-i18n-title={"navigation.indexers"}
        description="Manage Torznab and Newznab indexers for game discovery"
        actions={
          <>
            <Button
              variant="outline"
              className="h-10 justify-center sm:h-9"
              onClick={() => setIsProwlarrDialogOpen(true)}
              data-testid="button-sync-prowlarr"
            >
              <RefreshCw className="h-4 w-4 me-2" />
              <InterfaceText source={"interface.sync_prowlarr_e920ee8d"} />
            </Button>
            <Button
              className="h-10 justify-center sm:h-9"
              onClick={handleAdd}
              data-testid="button-add-indexer"
            >
              <Plus className="h-4 w-4 me-2" />
              <InterfaceText source={"interface.add_indexer_4362a9af"} />
            </Button>
          </>
        }
      />

      <div className="grid gap-4">
        {sortedIndexers.length > 0 ? (
          sortedIndexers.map((indexer: Indexer) => (
            <Card
              key={indexer.id}
              className={cn(!indexer.enabled && "bg-muted/30")}
              data-testid={`card-indexer-${indexer.id}`}
            >
              <CardHeader>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
                    <CardTitle
                      className={cn(
                        "min-w-0 break-words text-lg",
                        !indexer.enabled && "text-muted-foreground"
                      )}
                    >
                      {indexer.name}
                    </CardTitle>
                    <Badge
                      variant={indexer.protocol === "torznab" ? "default" : "secondary"}
                      className="uppercase"
                    >
                      {indexer.protocol === "json-catalog" ? (
                        <InterfaceText source="interface.json_catalog_2c1a40d4" />
                      ) : indexer.protocol === "newznab" ? (
                        <InterfaceText source={"interface.newznab_b5c013f2"} />
                      ) : indexer.protocol === "g4u" ? (
                        <InterfaceText source={"g4u.to"} />
                      ) : (
                        <InterfaceText source={"Torznab"} />
                      )}
                    </Badge>
                    <Badge
                      variant={indexer.enabled ? "default" : "secondary"}
                      data-testid={`status-indexer-${indexer.id}`}
                    >
                      {indexer.enabled ? (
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
                    <PriorityControl
                      id={indexer.id}
                      priority={indexer.priority}
                      onSave={(id, priority) => updatePriorityMutation.mutate({ id, priority })}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => testConnectionMutation.mutate({ id: indexer.id })}
                      disabled={testingIndexerId === indexer.id}
                      title="Test connection"
                      aria-label={formatInterfaceMessage(
                        "interface.test_connection_for_name_8d0baec5",
                        {
                          name: String(indexer.name ?? ""),
                        }
                      )}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.test_connection_for_name_8d0baec5",
                        {
                          name: String(indexer.name ?? ""),
                        }
                      )}
                      data-testid={`button-test-indexer-${indexer.id}`}
                      data-i18n-title={"interface.test_connection_e0f3b6b7"}
                    >
                      <Activity className="h-4 w-4" />
                    </Button>
                    <Switch
                      checked={indexer.enabled}
                      onCheckedChange={(enabled) =>
                        toggleEnabledMutation.mutate({ id: indexer.id, enabled })
                      }
                      data-testid={`switch-indexer-enabled-${indexer.id}`}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleEdit(indexer)}
                      aria-label={formatInterfaceMessage("interface.edit_name_4688b082", {
                        name: String(indexer.name ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage("interface.edit_name_4688b082", {
                        name: String(indexer.name ?? ""),
                      })}
                      data-testid={`button-edit-indexer-${indexer.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => deleteMutation.mutate(indexer.id)}
                      aria-label={formatInterfaceMessage("interface.delete_name_2617e173", {
                        name: String(indexer.name ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.delete_name_2617e173",
                        {
                          name: String(indexer.name ?? ""),
                        }
                      )}
                      data-testid={`button-delete-indexer-${indexer.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <CardDescription
                  className={cn("break-all", !indexer.enabled && "text-muted-foreground")}
                >
                  {indexer.url}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {indexer.rssEnabled && (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.rss_enabled_8106a582"} />
                    </Badge>
                  )}
                  {indexer.autoSearchEnabled && (
                    <Badge variant="outline">
                      <InterfaceText source={"interface.auto_search_76b877ea"} />
                    </Badge>
                  )}
                  {indexer.categories && indexer.categories.length > 0 && (
                    <Badge variant="outline">
                      {indexer.categories.length}{" "}
                      <InterfaceText source={"interface.categories_f075e98d"} />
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
                <InterfaceText source={"interface.no_indexers_configured_7bb52c06"} />
              </CardTitle>
              <CardDescription>
                <InterfaceText source={"interface.without_an_enabled_indexer_questar_fa8803f0"} />
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleAdd} data-testid="button-add-indexer-empty">
                <InterfaceText source={"interface.add_indexer_4362a9af"} />
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingIndexer ? (
                <InterfaceText source={"interface.edit_indexer_a13d9632"} />
              ) : (
                <InterfaceText source={"interface.add_indexer_4362a9af"} />
              )}
            </DialogTitle>
            <DialogDescription>
              <InterfaceText source={"interface.configure_a_torznab_torrent_or_new_5f822a70"} />
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                        placeholder="Jackett"
                        required
                        {...field}
                        data-testid="input-indexer-name"
                        data-i18n-placeholder={"interface.jackett_fe48299d"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="protocol"
                render={({ field }) => (
                  <FormItem>
                    <RequiredFormLabel required>
                      <InterfaceText source={"interface.protocol_4a57ebd5"} />
                    </RequiredFormLabel>
                    <Select onValueChange={field.onChange} value={field.value || "torznab"}>
                      <FormControl>
                        <SelectTrigger aria-required="true" data-testid="select-indexer-protocol">
                          <SelectValue
                            placeholder="Select protocol"
                            data-i18n-placeholder={"interface.select_protocol_4ae370d3"}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="torznab">
                          <InterfaceText source={"interface.torznab_torrent_548aea18"} />
                        </SelectItem>
                        <SelectItem value="json-catalog">
                          <InterfaceText source="interface.json_catalog_hydra_format_931fa886" />
                        </SelectItem>
                        <SelectItem value="newznab">
                          <InterfaceText source={"interface.newznab_usenet_a904cefb"} />
                        </SelectItem>
                        <SelectItem value="g4u">
                          <InterfaceText source={"interface.g4u_to_usenet_94b992f9"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      <InterfaceText
                        source={"interface.torznab_for_torrent_indexers_newzn_07aa0dd1"}
                      />{" "}
                      <InterfaceText source="interface.or_a_public_https_json_catalog_con_0b1ca305" />
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <RequiredFormLabel required>
                      {form.watch("protocol") === "json-catalog" ? (
                        <InterfaceText source="interface.catalog_https_url_7c6cfad4" />
                      ) : form.watch("protocol") === "newznab" ? (
                        <InterfaceText source={"interface.newznab_url_2486aec7"} />
                      ) : form.watch("protocol") === "g4u" ? (
                        <InterfaceText source="interface.g4u_to_url_b2eef5f5" />
                      ) : (
                        <InterfaceText source={"interface.torznab_url_c6924f74"} />
                      )}
                    </RequiredFormLabel>
                    <FormControl>
                      <Input
                        placeholder={
                          form.watch("protocol") === "json-catalog"
                            ? "https://example.com/catalog.json"
                            : form.watch("protocol") === "newznab"
                              ? "http://localhost:8080/api"
                              : form.watch("protocol") === "g4u"
                                ? "https://api.g4u.to/api"
                                : "http://localhost:9117/api/v2.0/indexers/all/results/torznab/"
                        }
                        data-i18n-placeholder={
                          form.watch("protocol") === "json-catalog"
                            ? "https://example.com/catalog.json"
                            : form.watch("protocol") === "newznab"
                              ? "http://localhost:8080/api"
                              : form.watch("protocol") === "g4u"
                                ? "https://api.g4u.to/api"
                                : "http://localhost:9117/api/v2.0/indexers/all/results/torznab/"
                        }
                        required
                        {...field}
                        data-testid="input-indexer-url"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="apiKey"
                render={({ field }) => (
                  <FormItem>
                    <RequiredFormLabel required={form.watch("protocol") !== "json-catalog"}>
                      <InterfaceText source={"interface.api_key_4ef4c78c"} />
                    </RequiredFormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={
                          form.watch("protocol") === "json-catalog"
                            ? "Not used for public JSON catalogs"
                            : "Enter API key"
                        }
                        disabled={form.watch("protocol") === "json-catalog"}
                        required={form.watch("protocol") !== "json-catalog"}
                        {...field}
                        data-testid="input-indexer-apikey"
                        data-i18n-placeholder={"interface.enter_api_key_2b85154e"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {form.watch("protocol") !== "json-catalog" && (
                <FormField
                  control={form.control}
                  name="allowInsecureLan"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2">
                      <div className="space-y-0">
                        <FormLabel className="text-sm">
                          <InterfaceText
                            source={"interface.allow_insecure_lan_connection_30e18c31"}
                          />
                        </FormLabel>
                        <FormDescription className="text-xs">
                          <InterfaceText
                            source={"interface.sends_the_api_key_over_plain_http_13981c90"}
                          />
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Checkbox
                          checked={!!field.value}
                          onCheckedChange={(checked) => field.onChange(!!checked)}
                          data-testid="checkbox-indexer-allow-insecure-lan"
                        />
                      </FormControl>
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
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value) || 1)}
                        data-testid="input-indexer-priority"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {form.watch("protocol") !== "json-catalog" && (
                <FormField
                  control={form.control}
                  name="categories"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        <InterfaceText source={"interface.categories_f075e98d"} />
                      </FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={availableCategories}
                          selected={field.value || []}
                          onChange={field.onChange}
                          placeholder={
                            loadingCategories
                              ? t("interface.loading_categories_efb98511")
                              : availableCategories.length > 0
                                ? t("interface.select_categories_cbcfbbf7")
                                : t("interface.save_indexer_first_to_load_categor_29a6e9ba")
                          }
                          data-i18n-placeholder={
                            loadingCategories
                              ? t("interface.loading_categories_efb98511")
                              : availableCategories.length > 0
                                ? t("interface.select_categories_cbcfbbf7")
                                : t("interface.save_indexer_first_to_load_categor_29a6e9ba")
                          }
                          lang={languageFor(
                            loadingCategories
                              ? "Loading categories..."
                              : availableCategories.length > 0
                                ? "Select categories..."
                                : "Save indexer first to load categories"
                          )}
                          dir={directionFor(
                            loadingCategories
                              ? "Loading categories..."
                              : availableCategories.length > 0
                                ? "Select categories..."
                                : "Save indexer first to load categories"
                          )}
                          emptyMessage="No categories available"
                          disabled={
                            loadingCategories ||
                            (!editingIndexer && availableCategories.length === 0)
                          }
                          data-testid="multi-select-categories"
                        />
                      </FormControl>
                      <FormDescription>
                        {editingIndexer ? (
                          <InterfaceText
                            source={"interface.select_the_torznab_categories_to_s_977a8233"}
                          />
                        ) : (
                          <InterfaceText
                            source={"interface.add_the_indexer_first_then_edit_it_64c7a691"}
                          />
                        )}
                      </FormDescription>
                      {categoriesSource === "fallback" && (
                        <div
                          role="status"
                          data-testid="category-fallback-notice"
                          className="rounded-md border border-amber-500/30 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
                        >
                          <InterfaceText
                            source={"interface.indexer_category_fallback_notice_bbe52ede"}
                          />
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  <InterfaceText source={"interface.cancel_35afca3b"} />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    const isValid = await form.trigger();
                    if (!isValid) {
                      return;
                    }

                    const formData = form.getValues();
                    testConnectionMutation.mutate({ formData });
                  }}
                  disabled={testingIndexerId !== null}
                  data-testid="button-test-connection-dialog"
                >
                  <Activity className="h-4 w-4 me-2" />
                  {testingIndexerId === "new" ? (
                    <InterfaceText source={"interface.testing_e29ac0e7"} />
                  ) : (
                    <InterfaceText source={"interface.test_connection_bd264e97"} />
                  )}
                </Button>
                <Button
                  type="submit"
                  disabled={addMutation.isPending || updateMutation.isPending}
                  data-testid="button-save-indexer"
                >
                  {addMutation.isPending || updateMutation.isPending ? (
                    <InterfaceText source="interface.saving_1ee0c88f" />
                  ) : editingIndexer ? (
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

      <Dialog open={isProwlarrDialogOpen} onOpenChange={setIsProwlarrDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              <InterfaceText source={"interface.sync_from_prowlarr_4d61275d"} />
            </DialogTitle>
            <DialogDescription>
              <InterfaceText source={"interface.automatically_import_all_your_inde_5e7f9269"} />
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="prowlarr-url" className="text-sm font-medium leading-none">
                <InterfaceText source={"interface.prowlarr_url_5f73642f"} />
              </label>
              <Input
                id="prowlarr-url"
                placeholder="http://localhost:9696"
                data-i18n-placeholder={"http://localhost:9696"}
                value={prowlarrUrl}
                onChange={(e) => {
                  handleProwlarrUrlChange(e.target.value);
                  setProwlarrDiagnostics(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="prowlarr-apikey" className="text-sm font-medium leading-none">
                <InterfaceText source={"interface.api_key_4ef4c78c"} />
              </label>
              <Input
                id="prowlarr-apikey"
                type="password"
                placeholder="Enter Prowlarr API Key"
                value={prowlarrApiKey}
                onChange={(e) => {
                  setProwlarrPrefilled(true);
                  setProwlarrApiKey(e.target.value);
                  setProwlarrDiagnostics(null);
                }}
                aria-describedby={
                  prowlarrApiKey === SAVED_KEY_PLACEHOLDER ? "prowlarr-apikey-saved" : undefined
                }
                data-i18n-placeholder={"interface.enter_prowlarr_api_key_914cef27"}
              />
              {prowlarrApiKey === SAVED_KEY_PLACEHOLDER && (
                <p id="prowlarr-apikey-saved" className="text-xs text-muted-foreground">
                  <InterfaceText source={"interface.using_the_saved_key_type_a_new_one_d7e5b4d5"} />
                </p>
              )}
            </div>
            <section
              aria-labelledby="prowlarr-defaults-heading"
              className="space-y-3 rounded-lg border p-3"
            >
              <div className="space-y-1">
                <h3 id="prowlarr-defaults-heading" className="text-sm font-medium leading-none">
                  <InterfaceText source={"interface.apply_to_all_synced_indexers_74a01ea1"} />
                </h3>
                <p className="text-xs text-muted-foreground">
                  <InterfaceText source={"interface.leave_a_field_empty_to_keep_what_p_7b31e565"} />
                </p>
              </div>
              <div className="flex flex-row items-start justify-between gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="prowlarr-insecure-lan"
                    className="text-sm font-medium leading-none"
                  >
                    <InterfaceText source={"interface.allow_insecure_lan_connection_30e18c31"} />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.required_when_prowlarr_is_reached_3e92453f"}
                    />
                  </p>
                </div>
                <Checkbox
                  id="prowlarr-insecure-lan"
                  className="mt-0.5"
                  checked={prowlarrInsecureLan}
                  onCheckedChange={(checked) => {
                    setProwlarrInsecureLan(checked === true);
                    setProwlarrInsecureLanTouched(true);
                    setProwlarrPrefilled(true);
                    setProwlarrDiagnostics(null);
                  }}
                  aria-describedby={
                    prowlarrNeedsInsecureLan ? "prowlarr-insecure-lan-warning" : undefined
                  }
                  data-testid="checkbox-prowlarr-insecure-lan"
                />
              </div>
              {prowlarrNeedsInsecureLan && (
                <p
                  id="prowlarr-insecure-lan-warning"
                  className="text-xs text-amber-700 in-[.dark]:text-amber-500"
                  data-testid="text-prowlarr-insecure-lan-warning"
                >
                  <InterfaceText source={"interface.this_prowlarr_url_uses_plain_http_b85a03ed"} />
                </p>
              )}
              <div className="space-y-2">
                <label htmlFor="prowlarr-priority" className="text-sm font-medium leading-none">
                  <InterfaceText source={"interface.priority_e68d9f29"} />
                </label>
                <Input
                  id="prowlarr-priority"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="100"
                  placeholder="Keep Prowlarr's priority"
                  value={prowlarrPriority}
                  onChange={(e) => {
                    setProwlarrPrefilled(true);
                    setProwlarrPriority(e.target.value);
                  }}
                  aria-invalid={prowlarrPriorityInvalid}
                  aria-describedby={prowlarrPriorityInvalid ? "prowlarr-priority-error" : undefined}
                  data-testid="input-prowlarr-priority"
                  data-i18n-placeholder={"interface.keep_prowlarr_s_priority_6e2049ff"}
                />
                {prowlarrPriorityInvalid && (
                  <p id="prowlarr-priority-error" className="text-xs text-destructive">
                    <InterfaceText
                      source={"interface.priority_must_be_a_whole_number_be_315bfac5"}
                    />
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <span id="prowlarr-categories-label" className="text-sm font-medium leading-none">
                  <InterfaceText source={"interface.categories_f075e98d"} />
                </span>
                <MultiSelect
                  options={PROWLARR_SYNC_CATEGORIES}
                  selected={prowlarrCategories}
                  onChange={(selected) => {
                    setProwlarrPrefilled(true);
                    setProwlarrCategories(selected);
                  }}
                  placeholder="Keep existing categories"
                  emptyMessage="No categories available"
                  aria-labelledby="prowlarr-categories-label"
                  data-testid="multi-select-prowlarr-categories"
                  data-i18n-placeholder={"interface.keep_existing_categories_f21c2a9b"}
                />
              </div>
            </section>
            {prowlarrDiagnostics && (
              <div className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium">
                    <InterfaceText source={"interface.prowlarr_management_api_404ed065"} />
                  </div>
                  <Badge
                    variant={prowlarrDiagnostics.management.success ? "default" : "destructive"}
                  >
                    {prowlarrDiagnostics.management.success ? (
                      <>
                        <InterfaceText source="interface.connected_7bf69370" />
                        {prowlarrDiagnostics.management.version && (
                          <>
                            {" "}
                            ·{" "}
                            <bdi dir="ltr" lang="und">
                              {prowlarrDiagnostics.management.version}
                            </bdi>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <InterfaceText source="interface.failed_5579c3d4" />
                        {prowlarrDiagnostics.management.status && (
                          <>
                            {" "}
                            <InterfaceText source={"· HTTP"} />{" "}
                            <bdi dir="ltr" lang="und">
                              {prowlarrDiagnostics.management.status}
                            </bdi>
                          </>
                        )}
                      </>
                    )}
                  </Badge>
                </div>
                {prowlarrDiagnostics.management.error && (
                  <p className="text-muted-foreground mt-1 text-sm">
                    <ApiErrorDetailText
                      source={prowlarrDiagnostics.management.error}
                      ownedSource={prowlarrDiagnostics.management.errorSource}
                      legacyApiFallback={false}
                    />
                  </p>
                )}
                {prowlarrDiagnostics.indexers.length > 0 && (
                  <ul className="mt-3 divide-y">
                    {prowlarrDiagnostics.indexers.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            <bdi dir="auto" lang="und">
                              {item.name}
                            </bdi>
                          </div>
                          {item.error && (
                            <div className="text-muted-foreground break-words text-xs">
                              <ApiErrorDetailText
                                source={item.error}
                                ownedSource={item.errorSource}
                                legacyApiFallback={false}
                              />
                            </div>
                          )}
                        </div>
                        <Badge variant={item.success ? "secondary" : "destructive"}>
                          {item.success ? (
                            <>
                              <InterfaceText source="interface.connected_7bf69370" />
                              {item.status && (
                                <>
                                  {" "}
                                  <InterfaceText source={"· HTTP"} />{" "}
                                  <bdi dir="ltr" lang="und">
                                    {item.status}
                                  </bdi>
                                </>
                              )}
                            </>
                          ) : (
                            <>
                              <InterfaceText source="interface.failed_5579c3d4" />
                              {item.status && (
                                <>
                                  {" "}
                                  <InterfaceText source={"· HTTP"} />{" "}
                                  <bdi dir="ltr" lang="und">
                                    {item.status}
                                  </bdi>
                                </>
                              )}
                            </>
                          )}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setIsProwlarrDialogOpen(false)}
                data-testid="button-cancel-prowlarr"
              >
                <InterfaceText source={"interface.cancel_35afca3b"} />
              </Button>
              <Button
                variant="outline"
                onClick={() => void diagnoseProwlarr()}
                disabled={diagnosingProwlarr || !prowlarrUrl || !prowlarrApiKey}
                data-testid="button-diagnose-prowlarr"
              >
                {diagnosingProwlarr ? (
                  <>
                    <Activity className="me-2 h-4 w-4 animate-spin" />
                    <InterfaceText source={"interface.testing_e29ac0e7"} />
                  </>
                ) : (
                  <InterfaceText source="interface.test_indexers_fb298fff" />
                )}
              </Button>
              <Button
                onClick={() => syncProwlarrMutation.mutate()}
                disabled={
                  syncProwlarrMutation.isPending ||
                  !prowlarrUrl ||
                  !prowlarrApiKey ||
                  prowlarrPriorityInvalid
                }
                data-testid="button-sync-prowlarr-confirm"
              >
                {syncProwlarrMutation.isPending ? (
                  <>
                    <Activity className="me-2 h-4 w-4 animate-spin" />
                    <InterfaceText source={"interface.syncing_9a4eda24"} />
                  </>
                ) : (
                  <InterfaceText source="interface.sync_indexers_8ae22cc2" />
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
