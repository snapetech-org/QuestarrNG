import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InterfaceText } from "@/components/InterfaceText";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { useInterfaceLanguage, formatInterfaceMessage } from "@/lib/interface-locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { SettingsCard } from "@/components/ui/settings-card";
import { Download } from "lucide-react";

interface ImportResult {
  title: string;
  outcome: "added" | "duplicate" | "not_found" | "failed";
  [idKey: string]: string | number;
}
/** The job a provider reports; each provider names its id fields differently. */
export interface LibraryJobView {
  id: string;
  state: "queued" | "running" | "completed" | "failed";
  total: number;
  processed: number;
  added: number;
  duplicates: number;
  skipped: number;
  failed: number;
  canRetry: boolean;
  recentResults: ImportResult[];
  message?: string;
  [completedKey: string]: unknown;
}
export interface LibraryImportConfig {
  /** Settings anchor and accessible name, e.g. "steam-library-import". */
  id: string;
  /** Provider name in messages, e.g. "Steam". */
  provider: string;
  /** "in Steam" / "on itch.io". */
  where: string;
  title: string;
  description: string;
  requirements: string;
  apiBase: string;
  /** Field holding a game's id in previews and results. */
  idKey: string;
  /** Body field of the job request that lists the selected ids. */
  bodyKey: string;
  /** Field of a job that lists the finished ids. */
  completedKey: string;
}

interface PreviewGame {
  title: string;
  alreadyTracked?: boolean;
  [idKey: string]: string | number | boolean | undefined;
}
interface JobResponse {
  job: LibraryJobView | null;
}
const PAGE_SIZE = 50;
/** Queued and running jobs still own their account’s import reservation. */
const active = (job?: LibraryJobView | null) => job?.state === "queued" || job?.state === "running";
const RESULT_LABELS = {
  added: "Added as Owned",
  duplicate: "Already tracked — progress preserved",
  not_found: "No eligible IGDB match — skipped",
  failed: "Import failed — retry this game",
};

/** Preview a paginated library and follow a persistent server job without losing selection. */
export function LibraryImportPanel({
  config,
  header,
  canPreview = true,
}: {
  config: LibraryImportConfig;
  /** Provider-specific controls shown above the preview, e.g. an API key form. */
  header?: ReactNode;
  canPreview?: boolean;
}) {
  const queryClient = useQueryClient();
  const { language, t } = useInterfaceLanguage();
  const count = (value: number) => value.toLocaleString(language);
  const { idKey, completedKey } = config;
  const jobKey = [`${config.apiBase}/import/jobs/current`];
  const idOf = (row: Record<string, unknown>) => row[config.idKey] as number;
  const [games, setGames] = useState<PreviewGame[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [previewedJobId, setPreviewedJobId] = useState<string | null>(null);
  const progress = useQuery<JobResponse>({
    queryKey: jobKey,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async () => (await apiRequest("GET", jobKey[0]!)).json(),
    refetchInterval: (query) => (active(query.state.data?.job) ? 2000 : false),
    retry: false,
  });
  const job = progress.data?.job;
  const jobId = job?.id;
  const jobState = job?.state;
  useEffect(() => {
    if (jobId && jobState !== "queued" && jobState !== "running") {
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    }
  }, [jobId, jobState, queryClient]);

  const preview = useMutation({
    mutationFn: async () =>
      (await apiRequest("GET", config.apiBase)).json() as Promise<{ games: PreviewGame[] }>,
    onSuccess: (data) => {
      // A fresh server preview supersedes historical job results (e.g. after deletion).
      // Active/new jobs may still overlay writes made after the preview.
      setPreviewedJobId(active(job) ? null : (job?.id ?? null));
      setGames(data.games);
      setSelected(
        new Set(data.games.filter((game) => !game.alreadyTracked).map((game) => idOf(game)))
      );
      setPage(0);
    },
  });
  /** Switch from preview selection to the accepted job and refetch its current checkpoint. */
  function followJob(data: JobResponse) {
    setPreviewedJobId(null);
    queryClient.setQueryData(jobKey, data);
    queryClient.invalidateQueries({ queryKey: jobKey });
    setSelected(new Set());
  }
  const importGames = useMutation({
    mutationFn: async (ids: number[]) =>
      (
        await apiRequest("POST", `${config.apiBase}/import/jobs`, { [config.bodyKey]: ids })
      ).json() as Promise<JobResponse>,
    onSuccess: followJob,
    onError: () => queryClient.invalidateQueries({ queryKey: jobKey }),
  });
  const retry = useMutation({
    mutationFn: async () =>
      (
        await apiRequest("POST", `${config.apiBase}/import/jobs/retry`)
      ).json() as Promise<JobResponse>,
    onSuccess: followJob,
    onError: () => queryClient.invalidateQueries({ queryKey: jobKey }),
  });
  const pending = preview.isPending || importGames.isPending || retry.isPending || active(job);
  const error = preview.error || importGames.error || retry.error || progress.error;
  const tracked = useMemo(
    () =>
      new Set([
        ...(games?.filter((game) => game.alreadyTracked).map((game) => game[idKey] as number) ??
          []),
        ...(job?.id !== previewedJobId
          ? ((job?.[completedKey] as number[] | undefined) ?? [])
          : []),
      ]),
    [games, job, previewedJobId, idKey, completedKey]
  );
  let jobStatus = "Import complete";
  if (active(job)) jobStatus = "Import in progress";
  else if (job?.state === "failed") jobStatus = "Import needs attention";
  const selectedIds = [...selected].filter((id) => !tracked.has(id));
  const visible =
    games?.filter((game) => game.title.toLowerCase().includes(search.toLowerCase())) ?? [];
  const eligible = visible.filter((game) => !tracked.has(idOf(game)));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const pageGames = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <SettingsCard
      id={config.id}
      icon={Download}
      title={<InterfaceText source={config.title} />}
      data-i18n-title={<InterfaceText source={config.title} />}
      description={<InterfaceText source={config.description} />}
      footer={
        <Button
          variant="outline"
          disabled={pending || !canPreview}
          onClick={() => {
            importGames.reset();
            retry.reset();
            preview.mutate();
          }}
        >
          {preview.isPending ? (
            <InterfaceText
              source="interface.reading_provider_library_f75041cd"
              values={{ provider: config.provider }}
            />
          ) : (
            <InterfaceText source="interface.preview_owned_games_af651361" />
          )}
        </Button>
      }
    >
      <p className="text-xs text-muted-foreground">
        <InterfaceText source={config.requirements} />
      </p>
      {header}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error instanceof ApiError ? (
            error.message
          ) : (
            <InterfaceText
              source="interface.could_not_complete_the_provider__43bb8f79"
              values={{ provider: config.provider }}
            />
          )}
        </p>
      )}
      {job && (
        <div className="rounded-md border bg-muted/30 p-4 space-y-3">
          <output
            className="block space-y-3"
            aria-label={formatInterfaceMessage("interface.provider_import_status_f8775cef", {
              provider: config.provider,
            })}
            data-i18n-aria-label={formatInterfaceMessage(
              "interface.provider_import_status_f8775cef",
              {
                provider: config.provider,
              }
            )}
          >
            <span className="block font-medium">
              <InterfaceText source={jobStatus} />
            </span>
            <progress
              aria-label={formatInterfaceMessage("interface.provider_import_progress_002b3b46", {
                provider: config.provider,
              })}
              data-i18n-aria-label={formatInterfaceMessage(
                "interface.provider_import_progress_002b3b46",
                {
                  provider: config.provider,
                }
              )}
              className="w-full h-2 accent-primary"
              value={job.processed}
              max={job.total}
            />
            <span className="block text-sm">
              <InterfaceText
                source="interface.processed_processed_of_total_gam_39ba8eb1"
                values={{ processed: count(job.processed), total: count(job.total) }}
              />
            </span>
            <span className="block text-xs text-muted-foreground">
              <InterfaceText
                source="interface.added_added_already_tracked_dupl_ef18f676"
                values={{
                  added: count(job.added),
                  duplicates: count(job.duplicates),
                  skipped: count(job.skipped),
                  failed: count(job.failed),
                }}
              />
            </span>
          </output>
          {active(job) && (
            <p className="text-xs text-muted-foreground">
              <InterfaceText source="interface.you_can_leave_this_page_progress_2c471cbe" />
            </p>
          )}
          {job.message && <p className="text-sm">{job.message}</p>}
          {job.canRetry && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => {
                preview.reset();
                importGames.reset();
                retry.mutate();
              }}
            >
              <InterfaceText source="interface.retry_unfinished_games_3c2d6bf5" />
            </Button>
          )}
          {job.recentResults.length > 0 && (
            <details className="text-xs">
              <summary className="cursor-pointer">
                <InterfaceText source="interface.recent_results_d3e4b4d0" />
              </summary>
              <div className="mt-2 space-y-1">
                {job.recentResults.map((row) => (
                  <p key={idOf(row)}>
                    {row.title}: <InterfaceText source={RESULT_LABELS[row.outcome]} />
                  </p>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
      {games && (
        <>
          <p className="text-sm">
            <InterfaceText
              source="interface.gamecount_games_where_selectedco_93e4df6a"
              values={{
                gameCount: count(games.length),
                where: config.where,
                selectedCount: count(selectedIds.length),
              }}
            />
          </p>
          <Input
            aria-label={formatInterfaceMessage("interface.filter_owned_provider_games_ccdbcbda", {
              provider: config.provider,
            })}
            data-i18n-aria-label={formatInterfaceMessage(
              "interface.filter_owned_provider_games_ccdbcbda",
              {
                provider: config.provider,
              }
            )}
            placeholder={formatInterfaceMessage("interface.filter_owned_provider_games_7a347db4", {
              provider: config.provider,
            })}
            data-i18n-placeholder={formatInterfaceMessage(
              "interface.filter_owned_provider_games_7a347db4",
              {
                provider: config.provider,
              }
            )}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pending || !eligible.length}
              onClick={() =>
                setSelected(
                  (current) => new Set([...current, ...eligible.map((game) => idOf(game))])
                )
              }
            >
              <InterfaceText
                source="interface.select_all_matching_count_e4f5cbb3"
                values={{ count: count(eligible.length) }}
              />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending || !selectedIds.length}
              onClick={() => setSelected(new Set())}
            >
              <InterfaceText source="interface.clear_selection_50a6b1e0" />
            </Button>
          </div>
          <Button
            className="w-full sm:w-auto"
            disabled={pending || !selectedIds.length}
            onClick={() => {
              preview.reset();
              retry.reset();
              importGames.mutate(selectedIds);
            }}
          >
            {importGames.isPending
              ? t("interface.starting_import_cf319b0c")
              : formatInterfaceMessage("interface.import_selected_count_bec070f7", {
                  count: count(selectedIds.length),
                })}
          </Button>
          <div className="max-h-64 overflow-y-auto rounded-md border p-3 space-y-3">
            {!visible.length && (
              <p className="text-sm text-muted-foreground">
                <InterfaceText source="interface.no_games_match_3e315762" />
              </p>
            )}
            {pageGames.map((game) => (
              <label key={idOf(game)} className="flex items-start gap-3 text-sm">
                <Checkbox
                  aria-label={formatInterfaceMessage("interface.import_title_7fa82e1c", {
                    title: game.title,
                  })}
                  data-i18n-aria-label={formatInterfaceMessage("interface.import_title_7fa82e1c", {
                    title: game.title,
                  })}
                  disabled={pending || tracked.has(idOf(game))}
                  checked={selected.has(idOf(game)) && !tracked.has(idOf(game))}
                  onCheckedChange={(checked) =>
                    setSelected((current) => {
                      const next = new Set(current);
                      if (checked === true) next.add(idOf(game));
                      else next.delete(idOf(game));
                      return next;
                    })
                  }
                />
                <span className="min-w-0 break-words">
                  {game.title}
                  {tracked.has(idOf(game)) && (
                    <span className="text-muted-foreground">
                      <InterfaceText source="interface.already_tracked_b785a252" />
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
            >
              <InterfaceText source="interface.previous_ead1fb48" />
            </Button>
            <span>
              <InterfaceText
                source="interface.page_current_of_total_8aa5cd30"
                values={{ current: count(currentPage + 1), total: count(pages) }}
              />
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= pages - 1}
              onClick={() => setPage(currentPage + 1)}
            >
              <InterfaceText source="interface.next_dce2da08" />
            </Button>
          </div>
        </>
      )}
    </SettingsCard>
  );
}
