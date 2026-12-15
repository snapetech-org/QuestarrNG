import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Cloud, Download, Eye, HelpCircle, ListChecks, Send, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SettingRow } from "@/components/ui/setting-row";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, apiRequest, throwIfResNotOk } from "@/lib/queryClient";
import type { CandidateReason, CandidateSignals } from "@shared/release-labels";

interface Candidate {
  id: string;
  releaseName: string;
  gameTitle: string | null;
  reasons: CandidateReason[];
  signals: CandidateSignals | null;
  priority: number;
  seenCount: number;
  suggestion: { label: string; confidence: number | null; model: string | null } | null;
}

interface CandidatesResponse {
  collecting: boolean;
  cloudSuggest: boolean;
  cloudAvailable: boolean;
  shareLabels: boolean;
  labels: string[];
  counts: Record<"pending" | "verified" | "ambiguous" | "rejected", number>;
  candidates: Candidate[];
}

const QUERY_KEY = ["/api/classification-candidates"];
const SHARE_PREVIEW_KEY = ["/api/classification-candidates/share/preview"];

interface SharePreview {
  enabled: boolean;
  url: string;
  batchId: string;
  rows: { releaseName: string; gameTitle: string; label: string; modelVersion: string }[];
  remaining: number;
  alreadyShared: number;
  skipped: number;
}

const REASON_LABEL: Record<CandidateReason, string> = {
  unresolved: "Unresolved",
  low_confidence: "Low confidence",
  disagreement: "Rules and model disagree",
  model_disagreement: "Local and cloud models disagree",
};

const percent = (value: number | null | undefined) =>
  value === null || value === undefined ? "n/a" : `${Math.round(value * 100)}%`;

/** The label a reviewer most likely wants: the cloud suggestion, else the local model's guess. */
function proposedLabel(candidate: Candidate): string | undefined {
  if (candidate.suggestion) return candidate.suggestion.label;
  const guess = candidate.signals?.local?.class;
  return guess && guess !== "unknown" ? guess : undefined;
}

function CandidateRow({
  candidate,
  labels,
  cloudSuggest,
  cloudAvailable,
  busy,
  onReview,
  onSuggest,
}: Readonly<{
  candidate: Candidate;
  labels: string[];
  cloudSuggest: boolean;
  cloudAvailable: boolean;
  busy: boolean;
  onReview: (id: string, body: Record<string, string>) => void;
  onSuggest: (id: string) => void;
}>) {
  // An explicit pick wins; otherwise follow the proposal, which can arrive after a cloud suggestion
  const [picked, setPicked] = useState<string | undefined>();
  const label = picked ?? proposedLabel(candidate);
  const { signals, suggestion } = candidate;
  const selectId = `candidate-label-${candidate.id}`;

  return (
    <li className="space-y-3 rounded-md border p-3" data-testid={`candidate-${candidate.id}`}>
      <div className="space-y-1">
        <p className="break-all font-mono text-sm">{candidate.releaseName}</p>
        <p className="text-xs text-muted-foreground">
          {candidate.gameTitle ? (
            `Searched for: ${candidate.gameTitle}`
          ) : (
            <InterfaceText source={"interface.no_game_title_cb320f6a"} />
          )}
          {candidate.seenCount > 1 ? ` · seen ${candidate.seenCount} times` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {candidate.reasons.map((reason) => (
          <Badge key={reason} variant="outline">
            {REASON_LABEL[reason]}
          </Badge>
        ))}
      </div>
      {signals && (
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
          <div>
            <dt className="inline font-medium">
              <InterfaceText source={"interface.rules_7b18fbce"} />{" "}
            </dt>
            <dd className="inline">{signals.rules.class}</dd>
          </div>
          <div>
            <dt className="inline font-medium">
              <InterfaceText source={"interface.local_model_704083ad"} />{" "}
            </dt>
            <dd className="inline">
              {signals.local ? (
                `${signals.local.class} (${percent(signals.local.confidence)})`
              ) : (
                <InterfaceText source={"interface.not_installed_fef1200c"} />
              )}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">
              <InterfaceText source={"interface.pipeline_cfdee2db"} />{" "}
            </dt>
            <dd className="inline">
              {signals.final.class} ({signals.final.source})
            </dd>
          </div>
        </dl>
      )}
      {suggestion && (
        <p className="text-xs">
          <span className="font-medium">
            <InterfaceText source={"interface.cloud_suggestion_not_verified_f065d27d"} />{" "}
          </span>
          {suggestion.label} ({percent(suggestion.confidence)}
          {suggestion.model ? `, ${suggestion.model}` : ""})
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <label htmlFor={selectId} className="sr-only">
          <InterfaceText source={"interface.label_for_c954fc52"} /> {candidate.releaseName}
        </label>
        <Select value={label ?? ""} onValueChange={setPicked}>
          <SelectTrigger id={selectId} className="min-h-11 sm:w-44">
            <SelectValue
              placeholder="Pick a label"
              data-i18n-placeholder={"interface.pick_a_label_b52f3a79"}
            />
          </SelectTrigger>
          <SelectContent>
            {labels.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          className="min-h-11"
          disabled={!label || busy}
          onClick={() => label && onReview(candidate.id, { action: "correct", label })}
        >
          <Check className="me-1 h-4 w-4" />

          <InterfaceText source={"interface.verify_label_8be12bda"} />
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={busy}
          onClick={() => onReview(candidate.id, { action: "ambiguous" })}
        >
          <HelpCircle className="me-1 h-4 w-4" />

          <InterfaceText source={"interface.ambiguous_ff7e43b7"} />
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={busy}
          onClick={() => onReview(candidate.id, { action: "reject" })}
        >
          <X className="me-1 h-4 w-4" />

          <InterfaceText source={"interface.not_an_example_086824bb"} />
        </Button>
        {cloudSuggest && cloudAvailable && !suggestion && (
          <Button
            size="sm"
            variant="ghost"
            className="min-h-11"
            disabled={busy}
            onClick={() => onSuggest(candidate.id)}
          >
            <Cloud className="me-1 h-4 w-4" />

            <InterfaceText source={"interface.ask_the_cloud_model_9dba52c9"} />
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * Review queue for active learning (docs/RELEASE_CLASSIFICATION.md). Shown only while
 * collection is on or candidates exist, so nothing changes for installs that never enable it.
 */
export default function ClassificationReviewSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data } = useQuery<CandidatesResponse>({ queryKey: QUERY_KEY });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const onError = (error: Error) =>
    toast({
      title: "Request failed",
      description: error.message,
      variant: "destructive",
    });

  const review = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, string> }) =>
      apiRequest("POST", `/api/classification-candidates/${id}/review`, body),
    onSuccess: refresh,
    onError,
  });
  const suggest = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/classification-candidates/${id}/suggest`),
    onSuccess: refresh,
    onError,
  });
  const clear = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/classification-candidates"),
    onSuccess: () => {
      setConfirmDelete(false);
      toast({ title: "Candidates deleted" });
      void refresh();
    },
    onError,
  });

  const preview = useQuery<SharePreview>({
    queryKey: SHARE_PREVIEW_KEY,
    enabled: previewOpen,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const toggleShare = useMutation({
    mutationFn: (shareLabels: boolean) =>
      apiRequest("PUT", "/api/settings/classification", { shareLabels }),
    onSuccess: () => {
      void refresh();
      void queryClient.invalidateQueries({ queryKey: ["/api/settings/classification"] });
      void queryClient.invalidateQueries({ queryKey: SHARE_PREVIEW_KEY });
    },
    onError,
  });
  const share = useMutation({
    mutationFn: async (batchId: string) => {
      const res = await apiRequest("POST", "/api/classification-candidates/share", { batchId });
      return (await res.json()) as { sent: number; remaining: number };
    },
    onError: (error: Error) => {
      onError(error);
      void queryClient.invalidateQueries({ queryKey: SHARE_PREVIEW_KEY });
    },
    onSuccess: ({ sent, remaining }) => {
      toast({
        title: `Shared ${sent} verified ${sent === 1 ? "label" : "labels"}`,
        description: remaining > 0 ? `${remaining} more can be sent next.` : undefined,
      });
      void queryClient.invalidateQueries({ queryKey: SHARE_PREVIEW_KEY });
      if (remaining === 0) setPreviewOpen(false);
    },
  });

  const exportVerified = async () => {
    try {
      const res = await apiFetch("/api/classification-candidates/export");
      await throwIfResNotOk(res);
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "verified-candidates.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      onError(error as Error);
    }
  };

  const cardRef = useRef<HTMLDivElement>(null);
  // Same condition as the early returns below: the card is only in the page when this holds
  const visible =
    Boolean(data?.counts) &&
    (Boolean(data?.collecting) || Object.values(data?.counts ?? {}).some((n) => n > 0));
  // The notification link ends in #classification-review: bring the card into view once it shows,
  // and again when a link to it is followed while the card is already on screen (wouter's
  // navigation does not scroll to anchors by itself)
  useEffect(() => {
    if (!visible) return;
    const scrollToCard = () => {
      if (window.location.hash === "#classification-review") {
        cardRef.current?.scrollIntoView({ block: "start" });
      }
    };
    scrollToCard();
    const events = ["pushState", "replaceState", "hashchange"];
    for (const event of events) window.addEventListener(event, scrollToCard);
    return () => {
      for (const event of events) window.removeEventListener(event, scrollToCard);
    };
  }, [visible]);

  if (!data?.counts) return null;
  const total = Object.values(data.counts).reduce((sum, n) => sum + n, 0);
  if (!data.collecting && !data.shareLabels && total === 0) return null;

  const busy = review.isPending || suggest.isPending;
  return (
    <Card id="classification-review" ref={cardRef} className="scroll-mt-4">
      <CardHeader>
        <div className="flex items-center space-x-3">
          <ListChecks className="h-5 w-5 text-muted-foreground" />
          <CardTitle as="h2" className="text-lg">
            <InterfaceText source={"interface.release_classification_review_fafdb14a"} />
          </CardTitle>
        </div>
        <CardDescription>
          <InterfaceText source={"interface.releases_the_classifier_was_unsu_d8a5eefc"} />
          {!data.collecting && (
            <InterfaceText source={"interface.collection_is_off_see_release_cl_082a5f36"} />
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="flex flex-wrap gap-2"
          aria-label="Candidate counts"
          data-i18n-aria-label={"interface.candidate_counts_e670503a"}
        >
          <Badge variant="secondary">
            {data.counts.pending} <InterfaceText source={"interface.to_review_746fe430"} />
          </Badge>
          <Badge variant="outline">{data.counts.verified} verified</Badge>
          <Badge variant="outline">{data.counts.ambiguous} ambiguous</Badge>
          <Badge variant="outline">
            {data.counts.rejected} <InterfaceText source={"interface.not_examples_c34464c9"} />
          </Badge>
        </div>

        {data.candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <InterfaceText source={"interface.nothing_waiting_for_review_fde0a6c8"} />
          </p>
        ) : (
          <ul className="max-h-[32rem] space-y-3 overflow-y-auto pe-1">
            {data.candidates.map((candidate) => (
              <CandidateRow
                key={candidate.id}
                candidate={candidate}
                labels={data.labels}
                cloudSuggest={data.cloudSuggest}
                cloudAvailable={data.cloudAvailable}
                busy={busy}
                onReview={(id, body) => review.mutate({ id, body })}
                onSuggest={(id) => suggest.mutate(id)}
              />
            ))}
          </ul>
        )}

        <fieldset className="space-y-3 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">
            <InterfaceText source={"interface.share_verified_labels_8d955893"} />
          </legend>
          <SettingRow
            id="classification-share"
            label="Share my verified labels automatically"
            description={
              <>
                <InterfaceText source={"interface.off_by_default_helps_improve_the_fec40a0b"} />
              </>
            }
            checked={data.shareLabels}
            disabled={toggleShare.isPending}
            onCheckedChange={(checked) => toggleShare.mutate(checked)}
          />
          <Button variant="outline" className="min-h-11" onClick={() => setPreviewOpen(true)}>
            <Eye className="me-2 h-4 w-4" />

            <InterfaceText source={"interface.see_what_will_be_sent_df6b6f6f"} />
          </Button>
        </fieldset>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="min-h-11"
            disabled={data.counts.verified === 0}
            onClick={exportVerified}
          >
            <Download className="me-2 h-4 w-4" />
            <InterfaceText source={"interface.export_verified_bc7618e1"} />
            {data.counts.verified})
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={total === 0}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="me-2 h-4 w-4" />

            <InterfaceText source={"interface.delete_all_candidates_d4500b31"} />
          </Button>
        </div>
      </CardContent>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              <InterfaceText source={"interface.labels_that_would_be_sent_896f47a3"} />
            </DialogTitle>
            <DialogDescription>
              <InterfaceText source={"interface.these_exact_rows_go_to_8b4cb13b"} />{" "}
              {preview.data?.url ?? (
                <InterfaceText source={"interface.the_collection_point_ef32885e"} />
              )}{" "}
              <InterfaceText source={"interface.at_the_next_automatic_run_or_now_3a2a1bfa"} />
            </DialogDescription>
          </DialogHeader>
          {preview.isLoading && (
            <p className="text-sm text-muted-foreground">
              <InterfaceText source={"interface.loading_2e7e4ae3"} />
            </p>
          )}
          {preview.data &&
            (preview.data.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                <InterfaceText source={"interface.no_verified_label_to_send_93cb6979"} />
                {preview.data.alreadyShared > 0 && ` ${preview.data.alreadyShared} already sent.`}
                {preview.data.skipped > 0 &&
                  ` ${preview.data.skipped} left out (no game title or too long).`}
              </p>
            ) : (
              <>
                <ul
                  className="max-h-80 space-y-2 overflow-y-auto"
                  aria-label="Rows to send"
                  data-i18n-aria-label={"interface.rows_to_send_6f2f5765"}
                >
                  {preview.data.rows.map((row) => (
                    <li
                      key={`${row.releaseName}|${row.gameTitle}`}
                      className="rounded-md border p-2 text-xs"
                    >
                      <p className="break-all font-mono">{row.releaseName}</p>
                      <p className="text-muted-foreground">
                        {row.gameTitle} · {row.label}{" "}
                        <InterfaceText source={"interface.model_91be05bf"} /> {row.modelVersion}
                      </p>
                    </li>
                  ))}
                </ul>
                {preview.data.remaining > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {preview.data.remaining}{" "}
                    <InterfaceText source={"interface.more_will_be_offered_after_this__84c04d2a"} />
                  </p>
                )}
              </>
            ))}
          {preview.data && !preview.data.enabled && (
            <p className="text-sm text-amber-500">
              <InterfaceText source={"interface.sharing_is_off_turn_on_share_my__6feecd84"} />
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setPreviewOpen(false)}>
              <InterfaceText source={"interface.close_cd86acc3"} />
            </Button>
            <Button
              className="min-h-11"
              disabled={!preview.data?.enabled || !preview.data.rows.length || share.isPending}
              onClick={() => preview.data && share.mutate(preview.data.batchId)}
            >
              <Send className="me-2 h-4 w-4" />
              <InterfaceText source={"interface.send_f28e14cf"} /> {preview.data?.rows.length ?? 0}{" "}
              now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              <InterfaceText source={"interface.delete_all_candidates_4801670a"} />
            </AlertDialogTitle>
            <AlertDialogDescription>
              <InterfaceText source={"interface.this_removes_every_collected_rel_19b7d347"} />{" "}
              {data.counts.verified}{" "}
              <InterfaceText source={"interface.you_verified_export_them_first_i_50236ca0"} />
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <InterfaceText source={"interface.cancel_35afca3b"} />
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => clear.mutate()}>
              <InterfaceText source={"interface.delete_5797ea6a"} />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
