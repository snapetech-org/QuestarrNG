import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SettingRow } from "@/components/ui/setting-row";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface RommSettingsView {
  enabled: boolean;
  url: string;
  apiToken: string;
  platformFolders: boolean;
  syncEnabled: boolean;
  scanAfterImport: boolean;
  lastSync: string | null;
}

interface SyncSummary {
  totalRoms: number;
  matched: number;
  alreadyOwned: number;
  markedOwned: number;
  notInLibrary: number;
}

const REPAIR_BATCH_SIZE = 500;

interface RepairProposal {
  gameId: string;
  title: string;
  from: string;
  to: string;
  currentFolder: string;
  expectedFolder: string;
  destinationExists: boolean;
}

interface RepairOutcome {
  gameId: string;
  title: string;
  moved: boolean;
  error?: string;
}

const EMPTY: RommSettingsView = {
  enabled: false,
  url: "",
  apiToken: "",
  platformFolders: false,
  syncEnabled: false,
  scanAfterImport: true,
  lastSync: null,
};

async function errorMessage(error: unknown): Promise<string> {
  const message = error instanceof Error ? error.message : String(error);
  // apiRequest throws "<status>: <body>"; the body is JSON with an `error` field.
  const body = message.replace(/^\d+:\s*/, "");
  try {
    const parsed = JSON.parse(body) as { error?: string };
    return parsed.error ?? body;
  } catch {
    return body;
  }
}

export function RommSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<RommSettingsView>({ queryKey: ["/api/settings/romm"] });
  const [form, setForm] = useState<RommSettingsView>(EMPTY);
  const [summary, setSummary] = useState<SyncSummary | null>(null);
  const [proposals, setProposals] = useState<RepairProposal[] | null>(null);
  const [failures, setFailures] = useState<RepairOutcome[]>([]);

  useEffect(() => {
    if (data) setForm({ ...EMPTY, ...data });
  }, [data]);

  const save = useMutation({
    mutationFn: async (values: RommSettingsView) => {
      const { lastSync: _lastSync, ...rest } = values;
      await apiRequest("POST", "/api/settings/romm", rest);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/romm"] });
      toast({ title: "RomM settings saved" });
    },
    onError: async (error) =>
      toast({
        title: "Could not save RomM settings",
        description: await errorMessage(error),
        variant: "destructive",
      }),
  });

  const test = useMutation({
    mutationFn: async () => {
      // Test what is on screen without saving it.
      const res = await apiRequest("POST", "/api/settings/romm/test", {
        url: form.url,
        apiToken: form.apiToken,
      });
      return (await res.json()) as { platforms: number };
    },
    onSuccess: (result) =>
      toast({
        title: "RomM reachable",
        description: `Connected. RomM reports ${result.platforms} platform(s).`,
      }),
    onError: async (error) =>
      toast({
        title: "RomM connection failed",
        description: await errorMessage(error),
        variant: "destructive",
      }),
  });

  const sync = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/settings/romm/sync");
      return (await res.json()) as { summary: SyncSummary };
    },
    onSuccess: (result) => {
      setSummary(result.summary);
      queryClient.invalidateQueries({ queryKey: ["/api/settings/romm"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    },
    onError: async (error) =>
      toast({
        title: "RomM sync failed",
        description: await errorMessage(error),
        variant: "destructive",
      }),
  });

  const scanFolders = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("GET", "/api/settings/romm/folder-repair");
      return (await res.json()) as { proposals: RepairProposal[] };
    },
    onSuccess: (result) => {
      setProposals(result.proposals);
      setFailures([]);
    },
    onError: async (error) =>
      toast({
        title: "Could not scan the library",
        description: await errorMessage(error),
        variant: "destructive",
      }),
  });

  const repairFolders = useMutation({
    mutationFn: async (toMove: RepairProposal[]) => {
      const gameIds = toMove.map((p) => p.gameId);
      const titleOf = new Map(toMove.map((p) => [p.gameId, p.title]));
      // The server takes at most 500 games per call. If a later call fails, what the earlier
      // ones moved is kept and the games that were not reached are reported as failures.
      const results: RepairOutcome[] = [];
      for (let i = 0; i < gameIds.length; i += REPAIR_BATCH_SIZE) {
        try {
          const res = await apiRequest("POST", "/api/settings/romm/folder-repair", {
            gameIds: gameIds.slice(i, i + REPAIR_BATCH_SIZE),
          });
          results.push(...((await res.json()) as { results: RepairOutcome[] }).results);
        } catch (error) {
          if (i === 0) throw error;
          const message = await errorMessage(error);
          for (const gameId of gameIds.slice(i)) {
            results.push({
              gameId,
              title: titleOf.get(gameId) ?? gameId,
              moved: false,
              error: message,
            });
          }
          break;
        }
      }
      return { results };
    },
    onSuccess: (result) => {
      const moved = result.results.filter((r) => r.moved).length;
      const failed = result.results.filter((r) => !r.moved);
      setFailures(failed);
      setProposals((current) =>
        (current ?? []).filter((p) => failed.some((f) => f.gameId === p.gameId))
      );
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      toast({
        title: `${moved} game(s) moved`,
        description: failed.length > 0 ? `${failed.length} could not be moved.` : undefined,
      });
    },
    onError: async (error) =>
      toast({
        title: "Could not move the games",
        description: await errorMessage(error),
        variant: "destructive",
      }),
  });

  if (isLoading) return null;

  const insecure = /^http:\/\//i.test(form.url);
  const set = <K extends keyof RommSettingsView>(key: K, value: RommSettingsView[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <Card>
      <CardContent className="pt-6 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            <InterfaceText source={"interface.romm_d42e27dc"} />
          </p>
          <p className="text-xs text-muted-foreground">
            <InterfaceText source={"interface.retro_and_console_games_imported_27dd024a"} />{" "}
            <a
              href="https://romm.app"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              <InterfaceText source={"interface.romm_d42e27dc"} />
            </a>{" "}
            <InterfaceText source={"interface.looks_for_them_and_questarr_can__a2aee219"} />
          </p>
        </div>

        <SettingRow
          id="romm-platform-folders"
          label="RomM platform folders"
          description={
            <>
              <InterfaceText source={"interface.place_imports_in_e7c39c05"} />{" "}
              <code>
                <InterfaceText source={"interface.library_root_platform_684209bb"} />
              </code>{" "}
              <InterfaceText source={"interface.using_romm_folder_names_8ad8c888"} />
              <code>snes</code>, <code>ps2</code>, <code>win</code>
              <InterfaceText source={"interface.point_the_library_root_at_romm_s_92b612ac"} />{" "}
              <code>roms</code>{" "}
              <InterfaceText source={"interface.folder_works_without_the_api_bel_aa046f31"} />
            </>
          }
          checked={form.platformFolders}
          onCheckedChange={(value) => set("platformFolders", value)}
        />

        <SettingRow
          id="romm-enabled"
          label="Connect to the RomM API"
          description={
            <>
              <InterfaceText source={"interface.needed_to_read_your_romm_library_1398806b"} />
            </>
          }
          checked={form.enabled}
          onCheckedChange={(value) => set("enabled", value)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="romm-url">
              <InterfaceText source={"interface.romm_url_4137a66d"} />
            </Label>
            <Input
              id="romm-url"
              placeholder="https://romm.example.com"
              data-i18n-placeholder={"interface.https_romm_example_com_ae767718"}
              value={form.url}
              onChange={(e) => set("url", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="romm-token">
              <InterfaceText source={"interface.api_token_b72c4cb2"} />
            </Label>
            <Input
              id="romm-token"
              type="password"
              autoComplete="off"
              placeholder="rmm_…"
              data-i18n-placeholder={"rmm_…"}
              value={form.apiToken}
              onChange={(e) => set("apiToken", e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.create_one_in_romm_under_profile_5dd6cc4e"} />
            </p>
          </div>
        </div>
        {insecure && (
          <p className="text-xs text-amber-500" role="alert">
            <InterfaceText source={"interface.this_url_uses_http_so_the_api_to_5edf2ff5"} />
          </p>
        )}

        <SettingRow
          id="romm-scan"
          label="Rescan RomM after an import"
          description={
            <>
              <InterfaceText source={"interface.a_romm_outage_never_fails_or_del_b33a205a"} />
            </>
          }
          checked={form.scanAfterImport}
          onCheckedChange={(value) => set("scanAfterImport", value)}
        />

        <SettingRow
          id="romm-sync"
          label="Mark games found in RomM as owned"
          description={
            <>
              <InterfaceText source={"interface.every_6_hours_games_in_your_wish_38911ffa"} />
            </>
          }
          checked={form.syncEnabled}
          onCheckedChange={(value) => set("syncEnabled", value)}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
            {save.isPending && <Loader2 className="me-2 h-4 w-4 motion-safe:animate-spin" />}

            <InterfaceText source={"interface.save_romm_settings_1e9683b2"} />
          </Button>
          <Button
            variant="outline"
            onClick={() => test.mutate()}
            disabled={test.isPending || !form.url || !form.apiToken}
          >
            {test.isPending && <Loader2 className="me-2 h-4 w-4 motion-safe:animate-spin" />}

            <InterfaceText source={"interface.test_connection_e0f3b6b7"} />
          </Button>
          <Button
            variant="outline"
            onClick={() => sync.mutate()}
            disabled={sync.isPending || !data?.enabled || !data.url || !data.apiToken}
          >
            {sync.isPending && <Loader2 className="me-2 h-4 w-4 motion-safe:animate-spin" />}

            <InterfaceText source={"interface.sync_now_a34dd8fe"} />
          </Button>
        </div>

        <div className="space-y-3 border-t pt-5">
          <div>
            <p className="text-sm font-medium">
              <InterfaceText source={"interface.fix_misplaced_platform_folders_2ca6a660"} />
            </p>
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.finds_games_stored_in_the_wrong__42e87a06"} />{" "}
              <code>win</code>
              <InterfaceText source={"interface.and_moves_them_to_the_right_one__cefcb3f4"} />
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => scanFolders.mutate()}
            disabled={scanFolders.isPending || !data?.platformFolders}
          >
            {scanFolders.isPending && <Loader2 className="me-2 h-4 w-4 motion-safe:animate-spin" />}

            <InterfaceText source={"interface.check_library_folders_d8e3aa45"} />
          </Button>
          {proposals?.length === 0 && failures.length === 0 && (
            <output className="block text-sm text-muted-foreground">
              <InterfaceText source={"interface.no_misplaced_folders_found_5dc52e91"} />
            </output>
          )}
          {proposals && proposals.length > 0 && (
            <>
              <ul
                className="space-y-2"
                aria-label="Folders to move"
                data-i18n-aria-label={"interface.folders_to_move_4706e838"}
              >
                {proposals.map((p) => (
                  <li key={p.gameId} className="rounded-md border p-3 text-sm">
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground break-all">
                      <code>{p.currentFolder}</code> → <code>{p.expectedFolder}</code>
                    </p>
                    {p.destinationExists && (
                      <p className="text-xs text-amber-500">
                        <InterfaceText
                          source={"interface.the_destination_already_exists_s_28f7d28f"}
                        />
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => repairFolders.mutate(proposals)}
                disabled={repairFolders.isPending}
              >
                {repairFolders.isPending && (
                  <Loader2 className="me-2 h-4 w-4 motion-safe:animate-spin" />
                )}
                <InterfaceText source={"interface.move_7f2c2a34"} /> {proposals.length} game
                {proposals.length === 1 ? "" : "s"}
              </Button>
            </>
          )}
          {failures.length > 0 && (
            <ul className="space-y-1 text-xs text-destructive" role="alert">
              {failures.map((f) => (
                <li key={f.gameId}>
                  {f.title}: {f.error}
                </li>
              ))}
            </ul>
          )}
        </div>

        {summary && (
          <p className="text-sm text-muted-foreground" role="status">
            {summary.totalRoms} <InterfaceText source={"interface.roms_in_romm_6cd614c4"} />{" "}
            {summary.matched} matched, {summary.markedOwned}{" "}
            <InterfaceText source={"interface.marked_as_owned_302de70e"} /> {summary.alreadyOwned}{" "}
            <InterfaceText source={"interface.already_owned_or_in_progress_bf869e1b"} />{" "}
            {summary.notInLibrary}{" "}
            <InterfaceText source={"interface.not_in_your_library_11765f9f"} />
          </p>
        )}
        {!summary && data?.lastSync && (
          <p className="text-xs text-muted-foreground">
            <InterfaceText source={"interface.last_sync_7a2cfca2"} />{" "}
            {new Date(data.lastSync).toLocaleString()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
