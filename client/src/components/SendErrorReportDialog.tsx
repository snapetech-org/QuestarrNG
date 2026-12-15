import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Copy, ExternalLink, Loader2, Send, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { buildGitHubIssueUrl } from "@/lib/send-logs";
import { copyToClipboard } from "@/lib/utils";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { InterfaceText } from "@/components/InterfaceText";
import { formatInterfaceMessage } from "@/lib/interface-locale";

interface SendErrorReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** id from a notification link of the form `error-report:<reportId>` */
  reportId: string | null;
}

interface PendingReportMeta {
  lineCount: number;
  appVersion: string;
  platform: string;
  timestamp: string;
}

interface SendSuccess {
  code: string;
  issueNumber: number;
}

type Step = "consent" | "sending" | "success" | "error";

/**
 * Consent + send flow for a server-detected error, opened from the
 * "An error occurred" notification (see NotificationCenter.tsx).
 *
 * Mirrors SendLogsDialog's UX, but the log bundle is built and scrubbed
 * server-side (server/error-telemetry.ts) — this dialog only fetches
 * metadata for the consent screen and confirms the send.
 */
export default function SendErrorReportDialog({
  open,
  onOpenChange,
  reportId,
}: Readonly<SendErrorReportDialogProps>) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("consent");
  const [result, setResult] = useState<SendSuccess | null>(null);
  const [sendError, setSendError] = useState<unknown | null>(null);

  const {
    data: meta,
    isLoading,
    isError,
    error: metaError,
    refetch: refetchMeta,
  } = useQuery<PendingReportMeta>({
    queryKey: ["/api/telemetry/pending", reportId],
    enabled: open && !!reportId,
    retry: false,
  });

  // Only a 404 means the report actually expired/was already sent. Any other
  // failure (network error, timeout, 5xx, auth) is a transient request error
  // the user should be able to retry rather than being told the report is gone.
  const metaExpired = isError && metaError instanceof ApiError && metaError.status === 404;
  const metaLoadFailed = isError && !metaExpired;

  const reset = useCallback(() => {
    setStep("consent");
    setResult(null);
    setSendError(null);
  }, []);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) reset();
      onOpenChange(nextOpen);
    },
    [onOpenChange, reset]
  );

  const handleSend = useCallback(async () => {
    if (!reportId) return;
    setStep("sending");
    try {
      const res = await apiRequest("POST", `/api/telemetry/pending/${reportId}/send`);
      const data = (await res.json()) as SendSuccess;
      setResult(data);
      setStep("success");
    } catch (err) {
      setSendError(err);
      setStep("error");
    } finally {
      queryClient.invalidateQueries({ queryKey: ["/api/telemetry/pending", reportId] });
    }
  }, [reportId, queryClient]);

  const handleCopyCode = useCallback(() => {
    if (!result) return;
    void copyToClipboard(result.code).then((succeeded) => {
      if (succeeded) {
        toast({
          title: "Copied",
          description: (language) =>
            formatInterfaceMessage(
              "interface.code_code_copied_to_clipboard_b1632d0c",
              { code: String(result.code ?? "") },
              language
            ),
        });
      } else {
        toast({
          title: "Copy failed",
          description: "Clipboard access denied",
          variant: "destructive",
        });
      }
    });
  }, [result, toast]);

  const issueUrl =
    result && meta ? buildGitHubIssueUrl(result.code, meta.appVersion, result.issueNumber) : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        {/* ── Expired / not found ─────────────────────────────────────────── */}
        {/* All metadata-query-derived states are scoped to step === "consent": after a
            successful send, the finally block below invalidates this query, which
            refetches the now-deleted report and 404s — without this guard that would
            replace the "success" screen with "Report no longer available". */}
        {step === "consent" && metaExpired && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                <InterfaceText source={"interface.report_no_longer_available_0a0acebc"} />
              </DialogTitle>
              <DialogDescription>
                <InterfaceText source={"interface.this_diagnostic_report_has_expired_91aabda2"} />
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                <InterfaceText source={"interface.close_cd86acc3"} />
              </Button>
            </DialogFooter>
          </>
        )}

        {/* ── Metadata request failed (not expired — network/server error) ──── */}
        {step === "consent" && metaLoadFailed && (
          <>
            <DialogHeader>
              <DialogTitle className="text-destructive">
                <InterfaceText source={"interface.couldn_t_load_report_f19f0c81"} />
              </DialogTitle>
              <DialogDescription>
                <ApiErrorDescription
                  error={metaError}
                  fallbackSource="interface.unknown_error_ce512b43"
                />
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => refetchMeta()}>
                <InterfaceText source={"interface.try_again_213e90fa"} />
              </Button>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                <InterfaceText source={"interface.close_cd86acc3"} />
              </Button>
            </DialogFooter>
          </>
        )}

        {/* ── Loading metadata ─────────────────────────────────────────────── */}
        {step === "consent" && !metaExpired && !metaLoadFailed && isLoading && (
          <>
            <DialogHeader>
              <DialogTitle>
                <InterfaceText source={"interface.loading_report_cbca9fe7"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.fetching_report_details_2356b693"} />
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
            </div>
          </>
        )}

        {/* ── Consent ─────────────────────────────────────────────────────── */}
        {!metaExpired && !metaLoadFailed && !isLoading && meta && step === "consent" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                <InterfaceText source={"interface.an_error_occurred_3c3ac06b"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.review_what_will_be_shared_before_6cd657c8"} />
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-1 text-sm">
              <p className="text-muted-foreground">
                <InterfaceText source={"interface.questarr_detected_an_unexpected_er_5b4f16e5"} />
              </p>

              <ul className="space-y-2 text-zinc-300">
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.log_content_5eadd164"} />
                    </strong>{" "}
                    <InterfaceText source={"interface.the_001c5f98"} /> {meta.lineCount}{" "}
                    <InterfaceText
                      source={"interface.most_recent_server_log_lines_aroun_be67035b"}
                    />
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.app_version_08303038"} />
                    </strong>{" "}
                    — {meta.appVersion}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.timestamp_29ade1c3"} />
                    </strong>{" "}
                    — {meta.timestamp}
                  </span>
                </li>
              </ul>

              <div className="flex items-start gap-2 rounded-lg border border-yellow-800/40 bg-yellow-950/30 p-3 text-yellow-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <p className="text-xs leading-relaxed">
                  <InterfaceText source={"interface.reports_are_stored_as_an_issue_in_5f23e7db"} />{" "}
                  <strong>
                    <InterfaceText source={"interface.private_62cb0d0c"} />
                  </strong>{" "}
                  <InterfaceText source={"interface.github_repository_visible_only_to_6beca8d3"} />
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                <InterfaceText source={"interface.dismiss_265915f3"} />
              </Button>
              <Button onClick={handleSend}>
                <Send className="me-2 h-4 w-4" />
                <InterfaceText source={"interface.send_report_40710893"} />
              </Button>
            </DialogFooter>
          </>
        )}

        {/* ── Sending ──────────────────────────────────────────────────────── */}
        {step === "sending" && (
          <>
            <DialogHeader>
              <DialogTitle>
                <InterfaceText source={"interface.sending_report_80416689"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.upload_in_progress_f8cba67a"} />
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                <InterfaceText source={"interface.uploading_diagnostic_report_42a6f60b"} />
              </p>
            </div>
          </>
        )}

        {/* ── Success ──────────────────────────────────────────────────────── */}
        {step === "success" && result && (
          <>
            <DialogHeader>
              <DialogTitle>
                <InterfaceText source={"interface.report_sent_b572f793"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.support_code_ready_c72da6d6"} />
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                <InterfaceText source={"interface.give_this_code_to_support_cc791e45"} />
              </p>

              <div className="flex items-center gap-3 rounded-xl border border-border bg-zinc-900 px-4 py-3">
                <span
                  className="flex-1 text-center font-mono text-3xl font-bold tracking-[0.3em] text-primary"
                  aria-label={formatInterfaceMessage("interface.support_code_code_a1b3e83c", {
                    code: String(result.code ?? ""),
                  })}
                  data-i18n-aria-label={"interface.support_code_code_a1b3e83c"}
                  data-i18n-aria-label-values={JSON.stringify({ code: String(result.code ?? "") })}
                >
                  {result.code}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCode}
                  aria-label="Copy support code"
                  data-i18n-aria-label={"interface.copy_support_code_73faae20"}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                onClick={() => handleOpenChange(false)}
                className="sm:me-auto"
              >
                <InterfaceText source={"interface.close_cd86acc3"} />
              </Button>
              {issueUrl && (
                <Button asChild>
                  <a href={issueUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="me-2 h-4 w-4" />
                    <InterfaceText source={"interface.create_github_issue_45ec6e6f"} />
                  </a>
                </Button>
              )}
            </DialogFooter>
          </>
        )}

        {/* ── Error ────────────────────────────────────────────────────────── */}
        {step === "error" && (
          <>
            <DialogHeader>
              <DialogTitle className="text-destructive">
                <InterfaceText source={"interface.send_failed_9e8824cc"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.error_details_d9f1dd53"} />
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                <ApiErrorDescription error={sendError} />
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={reset}>
                <InterfaceText source={"interface.try_again_213e90fa"} />
              </Button>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                <InterfaceText source={"interface.close_cd86acc3"} />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
