/**
 * Log submission utilities for the client's manual "Send Logs" flow (the
 * "Send Logs" button on the Logs page).
 *
 * PII scrubbing lives in `@shared/log-scrub` so it can also be used by the
 * server's automatic error-telemetry flow (see `server/error-telemetry.ts`)
 * without duplicating the regexes in two places.
 */

import { SUPPORT_WORKER_URL, GITHUB_ISSUES_URL } from "./support-config";
import { hasInterfaceMessage } from "./interface-locale";

import { scrubPii, scrubLogLines } from "@shared/log-scrub";
export { scrubPii, scrubLogLines };

// ── Worker communication ──────────────────────────────────────────────────────

export interface SendLogsPayload {
  logs: string;
  appVersion: string;
  platform: string;
  timestamp: string;
  /**
   * Distinguishes a manual user-initiated submission (omitted, the default)
   * from a telemetry report triggered by automatic error detection
   * (`server/error-telemetry.ts`). The worker doesn't act on this field yet —
   * it's forwarded so a future worker update can use it (e.g. for labeling).
   */
  reportType?: "telemetry-auto" | "telemetry-prompted";
}

export interface SendLogsSuccess {
  ok: true;
  code: string;
  issueNumber: number;
}

export interface SendLogsFailure {
  ok: false;
  status: number;
  message: string;
  messageKey?: string;
  messageValues?: Record<string, string | number>;
}

export type SendLogsResult = SendLogsSuccess | SendLogsFailure;

const SENT_REPORTS_KEY = "questarr.sentSupportReports";
const MAX_SENT_REPORTS = 100;
const DUPLICATE_WINDOW_MS = 60 * 60 * 1000;

interface ErrorSummary {
  module: string;
  message: string;
  count: number;
  detail: string;
}

function parseErrorSummaries(logLines: string[]): ErrorSummary[] {
  const summaries = new Map<string, ErrorSummary>();
  for (const line of logLines) {
    try {
      const entry = JSON.parse(line) as {
        level?: number;
        module?: string;
        msg?: string;
        error?: { name?: string; code?: string; message?: string };
      };
      if ((entry.level ?? 0) < 50 || !entry.msg) continue;
      const moduleName = entry.module || "application";
      const error = entry.error;
      const detail = error
        ? `${[error.name, error.code].filter(Boolean).join(" ")}${error.message ? `: ${error.message}` : ""}`
        : "";
      const key = `${moduleName}\n${entry.msg}\n${detail}`;
      const current = summaries.get(key);
      if (current) current.count += 1;
      else summaries.set(key, { module: moduleName, message: entry.msg, count: 1, detail });
    } catch {
      // Non-JSON log lines are retained in the report but cannot form a summary.
    }
  }
  return [...summaries.values()];
}

function reportFingerprint(logLines: string[], note: string): string {
  const summaries = parseErrorSummaries(logLines);
  const source = summaries.length
    ? summaries
        .map((item) => `${item.module}:${item.message}:${item.detail}`)
        .sort()
        .join("\n")
    : note.trim().toLowerCase();
  if (!source) return "";
  // FNV-1a gives a compact, deterministic localStorage key without retaining raw logs.
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function prepareReport(input: {
  logLines: string[];
  diagnostics: string;
  note: string;
  appVersion: string;
  platform: string;
}): { title: string; labels: string[]; note: string; logs: string; duplicateKey: string } {
  const note = scrubPii(input.note.trim());
  const summaries = parseErrorSummaries(input.logLines);
  const first = summaries[0];
  const title = first
    ? `Support log v${input.appVersion} - ${first.module}: ${first.message}${first.detail ? `: ${first.detail}` : ""}`
    : `Support log v${input.appVersion}${note ? ` - ${note.slice(0, 100)}` : ""}`;
  const labels = [
    "trigger:manual",
    `version:${input.appVersion}`,
    `platform:${input.platform.toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}`,
    ...(first ? [`module:${first.module.toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}`] : []),
  ];
  const summaryText = summaries.length
    ? `=== ERROR SUMMARY ===\n${summaries.map((item) => `${item.count}x [${item.module}] ${item.message}${item.detail ? `: ${item.detail}` : ""}`).join("\n")}`
    : "=== ERROR SUMMARY ===\nNo errors found in the selected logs.";
  const sections = [
    summaryText,
    note ? `=== USER NOTE ===\n${note}` : "",
    input.diagnostics.trim(),
    scrubLogLines(input.logLines),
  ].filter(Boolean);
  return {
    title,
    labels,
    note,
    logs: sections.join("\n\n"),
    duplicateKey: reportFingerprint(input.logLines, note),
  };
}

interface SentReport {
  key: string;
  code: string;
  sentAt: number;
}

export function loadSentReports(): SentReport[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SENT_REPORTS_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is SentReport =>
            !!item &&
            typeof item.key === "string" &&
            typeof item.code === "string" &&
            Number.isFinite(item.sentAt)
        )
      : [];
  } catch {
    return [];
  }
}

export function recordSentReport(key: string, code: string, sentAt: number): void {
  if (!key) return;
  try {
    const reports = loadSentReports().filter((item) => item.key !== key);
    reports.push({ key, code, sentAt });
    localStorage.setItem(SENT_REPORTS_KEY, JSON.stringify(reports.slice(-MAX_SENT_REPORTS)));
  } catch {
    // Duplicate detection is best-effort; blocked storage must not block log submission.
  }
}

export function findRecentDuplicate(
  logLines: string[],
  note: string,
  now = Date.now()
): { code: string; sentAt: number } | undefined {
  const key = reportFingerprint(logLines, note);
  if (!key) return undefined;
  const match = loadSentReports().find(
    (item) => item.key === key && now >= item.sentAt && now - item.sentAt < DUPLICATE_WINDOW_MS
  );
  return match ? { code: match.code, sentAt: match.sentAt } : undefined;
}

export async function sendLogs(payload: SendLogsPayload): Promise<SendLogsResult> {
  if (SUPPORT_WORKER_URL.includes("REPLACE_ME")) {
    return {
      ok: false,
      status: 0,
      message: "Log upload is not configured for this build.",
      messageKey: "Log upload is not configured for this build.",
    };
  }

  try {
    const response = await fetch(SUPPORT_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const data = (await response.json()) as { code: string; issueNumber: number };
      return { ok: true, code: data.code, issueNumber: data.issueNumber };
    }

    const errorMessages: Record<number, string> = {
      413: "Log payload is too large (> 500 KB). Try clearing old logs first.",
      429: "Rate limit reached (5 submissions per hour). Try again later.",
      502: "Log server could not reach GitHub. Try again in a moment.",
    };

    let message = errorMessages[response.status] ?? `Unexpected error (HTTP ${response.status}).`;
    let messageKey: string | undefined =
      errorMessages[response.status] ?? "Unexpected error (HTTP {status}).";
    let messageValues = errorMessages[response.status] ? undefined : { status: response.status };
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) {
        message = body.error;
        messageKey = hasInterfaceMessage(body.error) ? body.error : undefined;
        messageValues = messageKey?.includes("{status}") ? { status: response.status } : undefined;
      }
    } catch {
      // ignore — use the default message
    }

    return {
      ok: false,
      status: response.status,
      message,
      ...(messageKey ? { messageKey } : {}),
      ...(messageValues && messageKey ? { messageValues } : {}),
    };
  } catch (err) {
    // Browser fetch failures are normally TypeErrors such as "Failed to fetch".
    // Keep those implementation-specific details out of the UI so the stable
    // network message can be localized, while preserving other unexpected
    // errors for diagnosis.
    const isNetworkError = err instanceof TypeError;
    const networkMessage = "Network error — check your connection.";
    return {
      ok: false,
      status: 0,
      message: isNetworkError || !(err instanceof Error) ? networkMessage : err.message,
      ...(isNetworkError || !(err instanceof Error) ? { messageKey: networkMessage } : {}),
    };
  }
}

// ── GitHub issue URL builder ──────────────────────────────────────────────────

/** Owner/repo of the private log repository, used to build a cross-repo issue reference. */
const LOG_REPO = "Doezer/Questarr-logs";

/**
 * Builds a URL to open a new issue in the public Questarr repo.
 * The body is pre-filled with the support log number and a direct cross-repo
 * reference to the corresponding issue in the private log repository, so the
 * maintainer (or an assistant with access to both repos) can jump straight
 * from the public issue to the matching log entry.
 */
export function buildGitHubIssueUrl(code: string, appVersion: string, issueNumber: number): string {
  const title = encodeURIComponent(`[Support] Issue with Questarr v${appVersion}`);
  const body = encodeURIComponent(
    `**Support log #:** \`${code}\` (${LOG_REPO}#${issueNumber})\n` +
      `**App version:** ${appVersion}\n\n` +
      `<!-- Describe what happened and the steps to reproduce it. -->\n`
  );
  return `${GITHUB_ISSUES_URL}?title=${title}&body=${body}`;
}

// ── Platform detection ────────────────────────────────────────────────────────

export function detectPlatform(): string {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "Windows";
  if (/iPhone|iPad/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Mac OS X|macOS/i.test(ua)) return "macOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "Unknown";
}
