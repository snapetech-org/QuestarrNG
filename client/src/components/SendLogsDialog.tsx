import { useState, useCallback } from "react";
import { Copy, ExternalLink, Loader2, Send, ShieldAlert } from "lucide-react";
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
import {
  buildGitHubIssueUrl,
  detectPlatform,
  scrubLogLines,
  sendLogs,
  type SendLogsResult,
} from "@/lib/send-logs";
import { copyToClipboard } from "@/lib/utils";
import { InterfaceText } from "@/components/InterfaceText";
import { formatInterfaceMessage } from "@/lib/interface-locale";

interface SendLogsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Raw NDJSON lines currently visible in the log viewer */
  logLines: string[];
  getCurrentDate?: () => Date;
}

type Step = "consent" | "sending" | "success" | "error";

declare global {
  var __APP_VERSION__: string | undefined;
}

const APP_VERSION = globalThis.__APP_VERSION__ ?? "unknown";

export default function SendLogsDialog({
  open,
  onOpenChange,
  logLines,
  getCurrentDate,
}: Readonly<SendLogsDialogProps>) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("consent");
  const [result, setResult] = useState<SendLogsResult | null>(null);

  const reset = useCallback(() => {
    setStep("consent");
    setResult(null);
  }, []);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) reset();
      onOpenChange(nextOpen);
    },
    [onOpenChange, reset]
  );

  const handleSend = useCallback(async () => {
    setStep("sending");

    const scrubbedLogs = scrubLogLines(logLines);
    const currentDate = getCurrentDate?.() ?? new Date();
    const outcome = await sendLogs({
      logs: scrubbedLogs,
      appVersion: APP_VERSION,
      platform: detectPlatform(),
      timestamp: currentDate.toISOString(),
    });

    setResult(outcome);
    setStep(outcome.ok ? "success" : "error");
  }, [getCurrentDate, logLines]);

  const handleCopyCode = useCallback(() => {
    if (!result?.ok) return;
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

  const issueUrl = result?.ok
    ? buildGitHubIssueUrl(result.code, APP_VERSION, result.issueNumber)
    : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        {/* ── Consent ─────────────────────────────────────────────────────── */}
        {step === "consent" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                <InterfaceText source={"interface.send_logs_to_support_755fbd30"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.review_what_will_be_shared_before_6cd657c8"} />
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-1 text-sm">
              <p className="text-muted-foreground">
                <InterfaceText source={"interface.this_will_upload_your_current_serv_7d049388"} />
              </p>

              <ul className="space-y-2 text-zinc-300">
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.log_content_5eadd164"} />
                    </strong>{" "}
                    <InterfaceText source={"interface.the_001c5f98"} /> {logLines.length}{" "}
                    <InterfaceText
                      source={"interface.lines_currently_displayed_in_the_l_cd483529"}
                    />
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.app_version_08303038"} />
                    </strong>{" "}
                    — {APP_VERSION}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.platform_7bf2eed2"} />
                    </strong>{" "}
                    — {detectPlatform()}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 text-blue-400">•</span>
                  <span>
                    <strong>
                      <InterfaceText source={"interface.timestamp_29ade1c3"} />
                    </strong>{" "}
                    <InterfaceText source={"interface.current_date_time_utc_27234a33"} />
                  </span>
                </li>
              </ul>

              <div className="flex items-start gap-2 rounded-lg border border-yellow-800/40 bg-yellow-950/30 p-3 text-yellow-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <p className="text-xs leading-relaxed">
                  <InterfaceText source={"interface.logs_are_stored_as_an_issue_in_a_738f4d2d"} />{" "}
                  <strong>
                    <InterfaceText source={"interface.private_62cb0d0c"} />
                  </strong>{" "}
                  <InterfaceText source={"interface.github_repository_visible_only_to_8eb1c6bb"} />
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                <InterfaceText source={"interface.cancel_35afca3b"} />
              </Button>
              <Button
                onClick={() => {
                  handleSend();
                }}
                disabled={logLines.length === 0}
              >
                <Send className="me-2 h-4 w-4" />
                <InterfaceText source={"interface.send_logs_27f0d51e"} />
              </Button>
            </DialogFooter>
          </>
        )}

        {/* ── Sending ──────────────────────────────────────────────────────── */}
        {step === "sending" && (
          <>
            <DialogHeader>
              <DialogTitle>
                <InterfaceText source={"interface.uploading_logs_65eb1eeb"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.upload_in_progress_f8cba67a"} />
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                <InterfaceText source={"interface.scrubbing_pii_and_uploading_3fd0f6cc"} />
              </p>
            </div>
          </>
        )}

        {/* ── Success ──────────────────────────────────────────────────────── */}
        {step === "success" && result?.ok && (
          <>
            <DialogHeader>
              <DialogTitle>
                <InterfaceText source={"interface.logs_uploaded_4461fe26"} />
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

              <p className="text-sm text-muted-foreground">
                <InterfaceText source={"interface.or_open_a_public_github_issue_with_08a5c511"} />
              </p>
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
        {step === "error" && result && !result.ok && (
          <>
            <DialogHeader>
              <DialogTitle className="text-destructive">
                <InterfaceText source={"interface.upload_failed_52a23be9"} />
              </DialogTitle>
              <DialogDescription className="sr-only">
                <InterfaceText source={"interface.error_details_d9f1dd53"} />
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                {result.messageKey ? (
                  <InterfaceText source={result.messageKey} values={result.messageValues} />
                ) : (
                  <span lang="und" dir="auto">
                    {result.message}
                  </span>
                )}
              </p>
              {result.status === 429 && (
                <p className="text-xs text-zinc-500">
                  <InterfaceText source={"interface.you_can_submit_up_to_5_log_bundles_a8a4edf9"} />
                </p>
              )}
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
