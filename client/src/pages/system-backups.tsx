import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Archive,
  DatabaseBackup,
  Download,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, apiRequest, throwIfResNotOk } from "@/lib/queryClient";
import { getSocket } from "@/lib/socket";

type BackupKind = "manual" | "scheduled" | "pre-restore";

interface BackupSummary {
  name: string;
  kind: BackupKind;
  size: number;
  createdAt: number;
  manifest: {
    appVersion: string;
    dialect: "sqlite" | "postgres";
    encryptionKeySource: "env" | "db";
    includesScreenshots: boolean;
  } | null;
}

interface BackupSettings {
  intervalDays: number;
  retentionDays: number;
  includeScreenshots: boolean;
}

interface BackupsResponse {
  backups: BackupSummary[];
  settings: BackupSettings;
  state: { running: boolean; lastError: string | null };
  lastRestore: { ok: boolean; at: string; source: string; error?: string; warning?: string } | null;
  environment: {
    dialect: "sqlite" | "postgres";
    encryptionKeySource: "env" | "db";
    jwtSecretSource: "env" | "db";
    restartsAutomatically: boolean;
  };
}

interface RestoreResult {
  staged: boolean;
  appVersion: string;
  restarting: boolean;
}

const QUERY_KEY = ["/api/system/backups"];

const KIND_LABEL: Record<BackupKind, string> = {
  manual: "Manual",
  scheduled: "Scheduled",
  "pre-restore": "Before restore",
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export default function SystemBackupsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);

  const { data, isError, refetch } = useQuery<BackupsResponse>({
    queryKey: QUERY_KEY,
    refetchInterval: (query) => (query.state.data?.state.running ? 2000 : false),
  });

  const [interval, setIntervalDays] = useState("7");
  const [retention, setRetention] = useState("28");
  const [screenshots, setScreenshots] = useState(false);
  const savedSettings = data?.settings;
  const settingsLoaded = savedSettings !== undefined;
  useEffect(() => {
    if (!savedSettings) return;
    setIntervalDays(String(savedSettings.intervalDays));
    setRetention(String(savedSettings.retentionDays));
    setScreenshots(savedSettings.includeScreenshots);
  }, [savedSettings]);

  const [restoreTarget, setRestoreTarget] = useState<
    { kind: "stored"; backup: BackupSummary } | { kind: "upload"; file: File } | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupSummary | null>(null);
  const [restoreDone, setRestoreDone] = useState<RestoreResult | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    socket.on("backup:finished", refresh);
    return () => {
      socket.off("backup:finished", refresh);
    };
  }, [queryClient]);

  const createBackup = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/system/backups");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: (error: Error) =>
      toast({
        title: "Could not start the backup",
        description: error.message,
        variant: "destructive",
      }),
  });

  const saveSettings = useMutation({
    mutationFn: async (settings: BackupSettings) => {
      await apiRequest("PUT", "/api/system/backups/settings", settings);
    },
    onSuccess: () => {
      toast({ title: "Backup settings saved" });
      return queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error: Error) =>
      toast({
        title: "Could not save settings",
        description: error.message,
        variant: "destructive",
      }),
  });

  const deleteBackup = useMutation({
    mutationFn: async (name: string) => {
      await apiRequest("DELETE", `/api/system/backups/${encodeURIComponent(name)}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: (error: Error) =>
      toast({
        title: "Could not delete the backup",
        description: error.message,
        variant: "destructive",
      }),
  });

  const restore = useMutation({
    mutationFn: async (target: NonNullable<typeof restoreTarget>): Promise<RestoreResult> => {
      let res: Response;
      if (target.kind === "stored") {
        res = await apiFetch(
          `/api/system/backups/${encodeURIComponent(target.backup.name)}/restore`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ confirm: true }),
          }
        );
      } else {
        const form = new FormData();
        form.append("file", target.file);
        res = await apiFetch("/api/system/backups/restore", { method: "POST", body: form });
      }
      if (!res.ok) throw new Error(await errorMessage(res));
      return (await res.json()) as RestoreResult;
    },
    onSuccess: (result) => {
      setRestoreTarget(null);
      setRestoreDone(result);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error: Error) => {
      setRestoreTarget(null);
      toast({
        title: "Restore failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const downloadBackup = async (backup: BackupSummary) => {
    try {
      const res = await apiFetch(`/api/system/backups/${encodeURIComponent(backup.name)}/download`);
      await throwIfResNotOk(res);
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = backup.name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Could not download the backup",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  const running = data?.state.running ?? false;
  const backups = data?.backups ?? [];
  const env = data?.environment;
  const intervalNum = Number(interval);
  const retentionNum = Number(retention);
  const settingsValid =
    Number.isInteger(intervalNum) &&
    intervalNum >= 0 &&
    intervalNum <= 365 &&
    Number.isInteger(retentionNum) &&
    retentionNum >= 1 &&
    retentionNum <= 3650;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <PageHeader
          title="Backups"
          data-i18n-title={"interface.backups_2bddaf64"}
          description="Save your library and settings, and restore them on this or another install."
          actions={
            <>
              <input
                ref={fileInput}
                type="file"
                accept=".zip,application/zip"
                className="sr-only"
                aria-label="Backup file to restore"
                data-i18n-aria-label={"interface.backup_file_to_restore_47b688f2"}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setRestoreTarget({ kind: "upload", file });
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                className="h-11 justify-center sm:h-9"
                onClick={() => fileInput.current?.click()}
              >
                <Upload className="me-2 h-4 w-4" aria-hidden="true" />

                <InterfaceText source={"interface.restore_from_file_937fb22b"} />
              </Button>
              <Button
                className="h-11 justify-center sm:h-9"
                disabled={running || createBackup.isPending}
                onClick={() => createBackup.mutate()}
              >
                {running ? (
                  <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <DatabaseBackup className="me-2 h-4 w-4" aria-hidden="true" />
                )}
                {running ? (
                  <InterfaceText source={"interface.backing_up_fb75a003"} />
                ) : (
                  <InterfaceText source={"interface.back_up_now_cfa863b3"} />
                )}
              </Button>
            </>
          }
        />

        {isError && !data && (
          <div className="mb-4 flex items-center gap-3 text-sm text-destructive">
            <span>
              <InterfaceText source={"interface.could_not_load_the_backups_f8b68529"} />
            </span>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <InterfaceText source={"interface.retry_8036af59"} />
            </Button>
          </div>
        )}

        {restoreDone && (
          <Alert className="mb-4 border-emerald-700/50" role="status">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>
              <InterfaceText source={"interface.restore_ready_1fbcbd8a"} />
            </AlertTitle>
            <AlertDescription>
              {restoreDone.restarting ? (
                <InterfaceText source={"interface.questarr_is_restarting_to_apply__82761a71"} />
              ) : (
                <InterfaceText source={"interface.restart_questarr_to_apply_the_ba_7056e2e3"} />
              )}
            </AlertDescription>
          </Alert>
        )}

        {data?.lastRestore && (
          <Alert
            variant={data.lastRestore.ok ? "default" : "destructive"}
            className="mb-4"
            role="status"
          >
            <AlertTitle>
              {data.lastRestore.ok ? (
                <InterfaceText source={"interface.backup_restored_0f8fcec7"} />
              ) : (
                <InterfaceText source={"interface.the_last_restore_failed_8cd702e3"} />
              )}
            </AlertTitle>
            <AlertDescription className="break-words">
              {new Date(data.lastRestore.at).toLocaleString()}
              {data.lastRestore.error
                ? `: ${data.lastRestore.error}`
                : `. Sign in again if asked.${data.lastRestore.warning ? ` ${data.lastRestore.warning}` : ""}`}{" "}
              <button
                type="button"
                className="underline"
                onClick={async () => {
                  await apiRequest("DELETE", "/api/system/backups/last-restore");
                  await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
                }}
              >
                <InterfaceText source={"interface.dismiss_265915f3"} />
              </button>
            </AlertDescription>
          </Alert>
        )}

        {data?.state.lastError && (
          <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>
              <InterfaceText source={"interface.the_last_backup_failed_61ca1e07"} />
            </AlertTitle>
            <AlertDescription className="break-words">{data.state.lastError}</AlertDescription>
          </Alert>
        )}

        <Alert className="mb-4 border-amber-700/50">
          <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <AlertTitle>
            <InterfaceText source={"interface.keep_backups_private_358bff54"} />
          </AlertTitle>
          <AlertDescription>
            <InterfaceText source={"interface.a_backup_holds_your_password_has_f6ec14b5"} />
            {env?.encryptionKeySource === "env" && (
              <>
                {" "}
                <InterfaceText
                  source={"interface.your_credential_encryption_key_c_b6665299"}
                />{" "}
                <code>
                  <InterfaceText source={"interface.credentials_encryption_key_d7abb0d7"} />
                </code>{" "}
                <InterfaceText source={"interface.environment_variable_and_is_9ed1ed45"} />{" "}
                <strong>not</strong>{" "}
                <InterfaceText source={"interface.in_the_backup_keep_it_or_restore_4c173e5d"} />
              </>
            )}
            {env?.jwtSecretSource === "env" && (
              <>
                {" "}
                <InterfaceText source={"interface.your_67d07dca"} />{" "}
                <code>
                  <InterfaceText source={"interface.jwt_secret_861144d3"} />
                </code>{" "}
                <InterfaceText source={"interface.is_also_set_in_the_environment_a_6e238daf"} />
              </>
            )}
          </AlertDescription>
        </Alert>

        <section
          aria-labelledby="backup-settings-heading"
          className="mb-6 rounded-lg border border-[#374151]/40 bg-card p-4"
        >
          <h2 id="backup-settings-heading" className="mb-3 text-base font-semibold">
            <InterfaceText source={"interface.schedule_a3f9baec"} />
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="backup-interval">
                <InterfaceText source={"interface.back_up_every_days_f02c17de"} />
              </Label>
              <Input
                id="backup-interval"
                inputMode="numeric"
                className="h-11 sm:h-10"
                value={interval}
                onChange={(e) => setIntervalDays(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.text_0_turns_scheduled_backups_off_7b969080"} />
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="backup-retention">
                <InterfaceText source={"interface.keep_scheduled_backups_days_0d6aa5d6"} />
              </Label>
              <Input
                id="backup-retention"
                inputMode="numeric"
                className="h-11 sm:h-10"
                value={retention}
                onChange={(e) => setRetention(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.manual_and_before_restore_backup_ff160cc9"} />
              </p>
            </div>
            <div className="flex items-start gap-3 pt-6">
              <Switch
                id="backup-screenshots"
                checked={screenshots}
                onCheckedChange={setScreenshots}
                aria-label="Include journal screenshots"
                data-i18n-aria-label={"interface.include_journal_screenshots_e43491bd"}
              />
              <Label htmlFor="backup-screenshots" className="leading-snug">
                <InterfaceText source={"interface.include_journal_screenshots_e43491bd"} />
                <span className="block text-xs font-normal text-muted-foreground">
                  <InterfaceText source={"interface.can_make_backups_much_larger_c82e82a4"} />
                </span>
              </Label>
            </div>
          </div>
          <Button
            className="mt-4 h-11 w-full sm:h-9 sm:w-auto"
            disabled={!settingsLoaded || !settingsValid || saveSettings.isPending}
            onClick={() =>
              saveSettings.mutate({
                intervalDays: intervalNum,
                retentionDays: retentionNum,
                includeScreenshots: screenshots,
              })
            }
          >
            <InterfaceText source={"interface.save_schedule_d728c705"} />
          </Button>
        </section>

        <h2 className="mb-3 text-base font-semibold">
          <InterfaceText source={"interface.saved_backups_89561c33"} />
        </h2>
        {backups.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-slate-500">
            <Archive className="mb-3 h-10 w-10 opacity-30" aria-hidden="true" />
            <p className="text-sm">
              <InterfaceText source={"interface.no_backup_yet_28e7a3e2"} />
            </p>
          </div>
        ) : (
          <ul
            className="flex flex-col gap-3"
            aria-label="Saved backups"
            data-i18n-aria-label={"interface.saved_backups_89561c33"}
          >
            {backups.map((b) => (
              <li
                key={b.name}
                className="flex flex-col gap-3 rounded-lg border border-[#374151]/40 bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                data-testid={`backup-${b.name}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-white">{formatDate(b.createdAt)}</span>
                    <Badge variant="outline">{KIND_LABEL[b.kind]}</Badge>
                    {!b.manifest && (
                      <Badge className="border-red-700/50 bg-red-900/40 text-red-400">
                        <InterfaceText source={"interface.unreadable_da1e78d6"} />
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {formatSize(b.size)}
                    {b.manifest && ` · Questarr ${b.manifest.appVersion}`}
                    {b.manifest?.includesScreenshots && (
                      <InterfaceText source={"interface.with_screenshots_ee5773c7"} />
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className="h-11 flex-1 sm:h-9 sm:flex-none"
                    onClick={() => downloadBackup(b)}
                    aria-label={`Download backup from ${formatDate(b.createdAt)}`}
                    data-i18n-aria-label={`Download backup from ${formatDate(b.createdAt)}`}
                  >
                    <Download className="me-1.5 h-4 w-4" aria-hidden="true" />

                    <InterfaceText source={"interface.download_6964bb19"} />
                  </Button>
                  <Button
                    variant="secondary"
                    className="h-11 flex-1 sm:h-9 sm:flex-none"
                    disabled={!b.manifest}
                    onClick={() => setRestoreTarget({ kind: "stored", backup: b })}
                    aria-label={`Restore backup from ${formatDate(b.createdAt)}`}
                    data-i18n-aria-label={`Restore backup from ${formatDate(b.createdAt)}`}
                  >
                    <RotateCcw className="me-1.5 h-4 w-4" aria-hidden="true" />

                    <InterfaceText source={"interface.restore_0ff87f71"} />
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 w-11 p-0 sm:h-9 sm:w-9"
                    onClick={() => setDeleteTarget(b)}
                    aria-label={`Delete backup from ${formatDate(b.createdAt)}`}
                    data-i18n-aria-label={`Delete backup from ${formatDate(b.createdAt)}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <AlertDialog
          open={restoreTarget !== null}
          onOpenChange={(o) => !o && !restore.isPending && setRestoreTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                <InterfaceText source={"interface.restore_this_backup_3094d354"} />
              </AlertDialogTitle>
              <AlertDialogDescription>
                <InterfaceText source={"interface.everything_in_your_library_and_s_294342fe"} />
                {env && !env.restartsAutomatically && (
                  <InterfaceText source={"interface.you_will_need_to_restart_it_your_65800966"} />
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={restore.isPending}>
                <InterfaceText source={"interface.cancel_35afca3b"} />
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={restore.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  if (restoreTarget) restore.mutate(restoreTarget);
                }}
              >
                {restore.isPending ? (
                  <InterfaceText source={"interface.checking_the_backup_6db5eb36"} />
                ) : (
                  <InterfaceText source={"interface.restore_0ff87f71"} />
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                <InterfaceText source={"interface.delete_this_backup_1e86ec91"} />
              </AlertDialogTitle>
              <AlertDialogDescription>
                <InterfaceText source={"interface.the_file_is_removed_from_the_ser_32461fd6"} />
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                <InterfaceText source={"interface.cancel_35afca3b"} />
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (deleteTarget) deleteBackup.mutate(deleteTarget.name);
                  setDeleteTarget(null);
                }}
              >
                <InterfaceText source={"interface.delete_5797ea6a"} />
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
