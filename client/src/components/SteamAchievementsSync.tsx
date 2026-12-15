import { InterfaceText } from "@/components/InterfaceText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { SettingRow } from "@/components/ui/setting-row";
import { ACHIEVEMENT_PROGRESS_KEY } from "@/hooks/use-achievement-progress";

export interface SteamAchievementsStatus {
  available: boolean;
  enabled: boolean;
  lastSyncAt: string | null;
  lastGamesSynced: number;
  lastNewUnlocks: number;
  lastError: string | null;
}

const STATUS_KEY = ["/api/steam/achievements"];

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "Could not complete the Steam achievements request. Try again.";
}

function formatWhen(value: string): string {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Turn the Steam achievements sync on or off, see when it last ran and run it on demand. */
export function SteamAchievementsSync() {
  const queryClient = useQueryClient();

  const {
    data: status,
    error: statusError,
    refetch,
  } = useQuery<SteamAchievementsStatus>({
    queryKey: STATUS_KEY,
    queryFn: async () => (await apiRequest("GET", "/api/steam/achievements")).json(),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: STATUS_KEY });
    void queryClient.invalidateQueries({ queryKey: ACHIEVEMENT_PROGRESS_KEY });
  };

  const toggle = useMutation({
    mutationFn: async (enabled: boolean) =>
      (await apiRequest("PUT", "/api/steam/achievements", { enabled })).json(),
    onSuccess: (next: SteamAchievementsStatus) => queryClient.setQueryData(STATUS_KEY, next),
  });

  const syncNow = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/steam/achievements/sync")).json(),
    onSuccess: refresh,
    onError: refresh,
  });

  const error = toggle.error ?? syncNow.error;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        <InterfaceText source={"interface.keep_the_achievement_progress_of_58b5b43c"} />
      </p>

      <SettingRow
        id="steam-achievements-enabled"
        label="Sync Steam achievements"
        checked={status?.enabled ?? false}
        // An unavailable status only blocks turning the sync on; it can always be turned off.
        disabled={!status || toggle.isPending || (!status.available && !status.enabled)}
        onCheckedChange={(enabled) => toggle.mutate(enabled)}
      />

      {status && !status.available && (
        <p className="text-sm text-muted-foreground">
          <InterfaceText source={"interface.save_your_steam_id_above_and_add_d18e3e61"} />
        </p>
      )}

      {status?.enabled && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-4">
          <output
            className="block text-sm"
            aria-label="Steam achievements sync status"
            data-i18n-aria-label={"interface.steam_achievements_sync_status_401897c2"}
          >
            {status.lastSyncAt ? (
              `Last sync ${formatWhen(status.lastSyncAt)}: ${status.lastGamesSynced} game${
                status.lastGamesSynced === 1 ? "" : "s"
              } checked, ${
                status.lastNewUnlocks === 0
                  ? "no new unlocks"
                  : `${status.lastNewUnlocks} new unlock${status.lastNewUnlocks === 1 ? "" : "s"}`
              }.`
            ) : (
              <InterfaceText source={"interface.not_synced_yet_the_first_sync_re_ba78854b"} />
            )}
          </output>
          <p className="text-xs text-muted-foreground">
            <InterfaceText source={"interface.runs_automatically_every_12_hour_456180e7"} />
          </p>
          {status.lastError && (
            <p role="alert" className="text-sm text-destructive">
              {status.lastError}
            </p>
          )}
          <Button variant="outline" disabled={syncNow.isPending} onClick={() => syncNow.mutate()}>
            {syncNow.isPending ? (
              <InterfaceText source={"interface.syncing_431a9560"} />
            ) : (
              <InterfaceText source={"interface.sync_now_a34dd8fe"} />
            )}
          </Button>
        </div>
      )}

      {statusError && !status && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            <InterfaceText source={"interface.could_not_load_the_steam_achieve_770c9aaa"} />
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            <InterfaceText source={"interface.retry_8036af59"} />
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
