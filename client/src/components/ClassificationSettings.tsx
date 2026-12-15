import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eraser, Save, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingRow } from "@/components/ui/setting-row";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

type Mode = "hybrid" | "local" | "cloud";

interface Values {
  mode: Mode;
  localThreshold: number;
  holdUnknown: boolean;
  collect: boolean;
  cloudSuggest: boolean;
  lowConfidence: number;
  maxCandidates: number;
  shareLabels?: boolean;
}

interface SettingsResponse {
  settings: Values;
  /** setting name -> the environment variable that fixes it */
  locked: Partial<Record<keyof Values, string>>;
  localModel: { installed: boolean; version: string | null; path: string };
  cloud: { configured: boolean; model: string };
  /** null when the count could not be read */
  cache?: { entries: number | null };
}

export const CLASSIFICATION_SETTINGS_KEY = ["/api/settings/classification"];

const MODES: { value: Mode; label: string; help: string }[] = [
  {
    value: "hybrid",
    label: "Hybrid (recommended)",
    help: "Rules, then the local model. The cloud model is asked only when those cannot decide.",
  },
  {
    value: "local",
    label: "Local only",
    help: "Rules and the local model. Nothing is ever sent to a cloud provider.",
  },
  {
    value: "cloud",
    label: "Cloud only (legacy)",
    help: "The previous behaviour: the TypeSafe/Jev check alone. Needs a TypeSafe key.",
  },
];

/** Keeps a saved fraction such as 0.705 readable as 70.5 instead of rounding it. */
const toPercent = (value: number) => String(Number((value * 100).toFixed(4)));

/** null when the text is not a number above 0 and at most 100 (decimals allowed). */
function parsePercent(text: string): number | null {
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(text.trim())) return null;
  const value = Number(text);
  return value > 0 && value <= 100 ? Number((value / 100).toFixed(6)) : null;
}

/** null when the text is not a whole number in range. */
function parseWhole(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

const sameValue = (a: unknown, b: unknown) =>
  typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : a === b;

function LockedNote({ name }: Readonly<{ name: string | undefined }>) {
  if (!name) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      <InterfaceText source={"interface.fixed_by_the_472b1d71"} /> <code>{name}</code>{" "}
      <InterfaceText source={"interface.environment_variable_unset_it_to_e9ad7c03"} />
    </span>
  );
}

/** The edited values that differ from the saved ones and are not fixed by an environment variable. */
function changedValues(
  edited: Values,
  current: Values,
  locked: Partial<Record<keyof Values, unknown>>
): Partial<Values> {
  const changes: Partial<Values> = {};
  for (const key of Object.keys(edited) as (keyof Values)[]) {
    if (!(key in locked) && !sameValue(edited[key], current[key])) {
      Object.assign(changes, { [key]: edited[key] });
    }
  }
  return changes;
}

/**
 * Release classification settings (docs/RELEASE_CLASSIFICATION.md): the classifier mode and
 * thresholds, and the active-learning options. An environment variable still wins over a saved
 * value, so a setting it fixes is shown read-only.
 */
export default function ClassificationSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data } = useQuery<SettingsResponse>({
    queryKey: CLASSIFICATION_SETTINGS_KEY,
    // The provider is configured elsewhere on the page, so the status must be read again on return
    staleTime: 0,
    refetchOnMount: "always",
  });

  const [mode, setMode] = useState<Mode>("hybrid");
  const [threshold, setThreshold] = useState("70");
  const [holdUnknown, setHoldUnknown] = useState(false);
  const [collect, setCollect] = useState(false);
  const [cloudSuggest, setCloudSuggest] = useState(false);
  const [lowConfidence, setLowConfidence] = useState("85");
  const [maxCandidates, setMaxCandidates] = useState("5000");

  const settings = data?.settings;
  useEffect(() => {
    if (!settings) return;
    setMode(settings.mode);
    setThreshold(toPercent(settings.localThreshold));
    setHoldUnknown(settings.holdUnknown);
    setCollect(settings.collect);
    setCloudSuggest(settings.cloudSuggest);
    setLowConfidence(toPercent(settings.lowConfidence));
    setMaxCandidates(String(settings.maxCandidates));
  }, [settings]);

  const save = useMutation({
    mutationFn: (body: Partial<Values>) => apiRequest("PUT", "/api/settings/classification", body),
    // Awaiting the refetch keeps Save disabled until the form holds the saved values
    onSuccess: async () => {
      toast({ title: "Classification settings saved" });
      await queryClient.invalidateQueries({ queryKey: CLASSIFICATION_SETTINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["/api/classification-candidates"] });
    },
    onError: (error: Error) =>
      toast({
        title: "Could not save",
        description: error.message,
        variant: "destructive",
      }),
  });

  const clearCache = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/settings/classification/cache");
      return (await response.json()) as { cleared: number };
    },
    onSuccess: async ({ cleared }) => {
      toast({
        title: "Classification cache cleared",
        description: `${cleared} stored verdict${cleared === 1 ? "" : "s"} removed.`,
      });
      await queryClient.invalidateQueries({ queryKey: CLASSIFICATION_SETTINGS_KEY });
    },
    onError: (error: Error) =>
      toast({
        title: "Could not clear the cache",
        description: error.message,
        variant: "destructive",
      }),
  });

  if (!data?.settings || !data.localModel || !data.cloud) return null;
  const { locked, localModel, cloud } = data;
  const current = data.settings;

  const thresholdValue = parsePercent(threshold);
  const lowConfidenceValue = parsePercent(lowConfidence);
  const maxValue = parseWhole(maxCandidates, 100, 50000);
  // A setting fixed by an environment variable is never sent, so its text cannot block saving
  const valid =
    (!!locked.localThreshold || thresholdValue !== null) &&
    lowConfidenceValue !== null &&
    maxValue !== null;

  // Only what changed and can change: a locked setting would be refused, and an untouched value
  // must not overwrite a change made from another session since this form loaded
  const changes: Partial<Values> =
    valid && lowConfidenceValue !== null && maxValue !== null
      ? changedValues(
          {
            mode,
            localThreshold: thresholdValue ?? current.localThreshold,
            holdUnknown,
            collect,
            cloudSuggest,
            lowConfidence: lowConfidenceValue,
            maxCandidates: maxValue,
          },
          current,
          locked
        )
      : {};
  const dirty = Object.keys(changes).length > 0;

  const onSave = () => {
    if (valid && dirty) save.mutate(changes);
  };

  const modelVersion = localModel.version ? ` (${localModel.version})` : "";
  const localModelLabel = localModel.installed
    ? `Local model installed${modelVersion}`
    : "Local model not installed";
  const modeHelp = MODES.find((item) => item.value === mode)?.help;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-3">
          <Sparkles className="h-5 w-5 text-muted-foreground" />
          <CardTitle as="h2" className="text-lg">
            <InterfaceText source={"interface.release_classification_c622a426"} />
          </CardTitle>
        </div>
        <CardDescription>
          <InterfaceText source={"interface.decides_whether_a_release_is_the_8354611e"} />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div
          className="flex flex-wrap gap-2"
          aria-label="Classifier status"
          data-i18n-aria-label={"interface.classifier_status_b04b6666"}
        >
          <Badge variant={localModel.installed ? "secondary" : "outline"}>{localModelLabel}</Badge>
          <Badge variant={cloud.configured ? "secondary" : "outline"}>
            {cloud.configured ? (
              `Cloud provider: ${cloud.model}`
            ) : (
              <InterfaceText source={"interface.no_cloud_provider_configured_ee649618"} />
            )}
          </Badge>
        </div>

        <div className="space-y-2">
          <Label htmlFor="classification-mode">
            <InterfaceText source={"interface.classification_type_c215682b"} />
          </Label>
          <Select
            value={mode}
            onValueChange={(value) => setMode(value as Mode)}
            disabled={!!locked.mode}
          >
            <SelectTrigger id="classification-mode" className="min-h-11 sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{modeHelp}</p>
          <LockedNote name={locked.mode} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="classification-threshold">
              <InterfaceText source={"interface.local_model_confidence_fd692af9"} />
            </Label>
            <Input
              id="classification-threshold"
              inputMode="numeric"
              className="min-h-11"
              value={threshold}
              disabled={!!locked.localThreshold}
              aria-invalid={thresholdValue === null}
              onChange={(e) => setThreshold(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.below_this_the_local_model_absta_ded71a72"} />
            </p>
            <LockedNote name={locked.localThreshold} />
          </div>
          <SettingRow
            id="classification-hold-unknown"
            label="Hold unclassifiable releases"
            description={
              <>
                <InterfaceText source={"interface.keep_releases_no_layer_could_cla_53ae2ad1"} />
              </>
            }
            extra={<LockedNote name={locked.holdUnknown} />}
            checked={holdUnknown}
            disabled={!!locked.holdUnknown}
            onCheckedChange={setHoldUnknown}
            className="rounded-md border p-3"
          />
        </div>

        <fieldset className="space-y-4 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">
            <InterfaceText source={"interface.active_learning_5330b383"} />
          </legend>
          <p className="text-xs text-muted-foreground">
            <InterfaceText source={"interface.off_by_default_keeps_the_release_7719b366"} />
          </p>
          <SettingRow
            id="classification-collect"
            label="Collect uncertain releases"
            extra={<LockedNote name={locked.collect} />}
            checked={collect}
            disabled={!!locked.collect}
            onCheckedChange={setCollect}
          />
          <SettingRow
            id="classification-cloud-suggest"
            label="Allow cloud suggestions"
            description={
              <>
                <InterfaceText source={"interface.adds_an_ask_the_cloud_model_butt_71f5562d"} />
                {!cloud.configured && (
                  <InterfaceText source={"interface.needs_a_typesafe_key_2da51d21"} />
                )}
              </>
            }
            extra={<LockedNote name={locked.cloudSuggest} />}
            checked={cloudSuggest}
            disabled={!!locked.cloudSuggest}
            onCheckedChange={setCloudSuggest}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="classification-low-confidence">
                <InterfaceText source={"interface.low_confidence_below_977ba7e7"} />
              </Label>
              <Input
                id="classification-low-confidence"
                inputMode="numeric"
                className="min-h-11"
                value={lowConfidence}
                aria-invalid={lowConfidenceValue === null}
                onChange={(e) => setLowConfidence(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.a_decided_release_under_this_con_a41c9cf1"} />
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="classification-max-candidates">
                <InterfaceText source={"interface.maximum_candidates_kept_3f00107f"} />
              </Label>
              <Input
                id="classification-max-candidates"
                inputMode="numeric"
                className="min-h-11"
                value={maxCandidates}
                aria-invalid={maxValue === null}
                onChange={(e) => setMaxCandidates(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.collection_stops_here_until_you__87d06982"} />
              </p>
            </div>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-start justify-between gap-4 rounded-md border p-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              <InterfaceText source={"interface.classification_cache_b99e50e7"} />
            </p>
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.verdicts_are_kept_for_a_week_so__e1137099"} />
              {typeof data.cache?.entries === "number" &&
                ` ${data.cache.entries} stored verdict${data.cache.entries === 1 ? "" : "s"}.`}
            </p>
          </div>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={clearCache.isPending}
            onClick={() => clearCache.mutate()}
          >
            <Eraser className="me-2 h-4 w-4" />

            <InterfaceText source={"interface.clear_classification_cache_d4295bfc"} />
          </Button>
        </div>

        <Button className="min-h-11" disabled={!valid || !dirty || save.isPending} onClick={onSave}>
          <Save className="me-2 h-4 w-4" />

          <InterfaceText source={"interface.save_classification_settings_604d05ad"} />
        </Button>
      </CardContent>
    </Card>
  );
}
