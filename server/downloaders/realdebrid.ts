import {
  parseServiceMessageDescriptor,
  serviceErrorValue,
  serviceErrorResult,
  ServiceMessageError,
  type ServiceMessageDescriptor,
  type ServiceMessageFragment,
  serviceMessage,
} from "../../shared/service-messages.js";
import { constants as fsConstants } from "node:fs";
import * as fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import type { Downloader, DownloadDetails, DownloadStatus, DdlJob } from "../../shared/schema.js";
import { getHosterCaps } from "../../shared/downloader-types.js";
import { DDL_MAX_LINKS } from "../../shared/ddl-links.js";
import { storage } from "../storage.js";
import { downloadersLogger } from "../logger.js";
import { safeFetch } from "../ssrf.js";
import { fetchWithMagnetDetection, getErrorMessage } from "./utils.js";
import type {
  DownloadRequest,
  DownloaderActionResult,
  DownloadResult,
  DownloaderClient,
} from "./types.js";
import { getRealDebridAccessToken } from "./realdebrid-auth.js";
import {
  copyRemoteFile,
  beginStagingJob,
  trackedDownloadIds,
  stagingJobs,
  jobKey,
  resolveStagedPaths,
  type StagingJob,
} from "./debrid-staging.js";
import {
  ddlJobDetails,
  ddlJobStatus,
  registerDdlJob,
  stageDdlParts,
  type AddLinksInput,
} from "./ddl-staging.js";

export const REAL_DEBRID_API_URL = "https://api.real-debrid.com/rest/1.0";

const DDL_ID = /^ddl[a-f0-9]{32}$/;
export const isDdlJobId = (id: string): boolean => DDL_ID.test(id);
export interface DdlLinkCheck {
  link: string;
  supported: boolean;
  host?: string | undefined;
  filename?: string | undefined;
  filesize?: number | undefined;
  error?: string | undefined;
}

let cachedFolderPatterns: { at: number; patterns: RegExp[] } | undefined;
function parseFolderPattern(source: string): RegExp | null {
  // These expressions come from Real-Debrid's authenticated API response, but
  // cap their size because they're evaluated against links supplied by users.
  if (source.length > 512) return null;
  const match = /^\/(.*)\/([a-z]*)$/s.exec(source);
  try {
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- This is the provider's folder-pattern response, bounded above; no user text is compiled as a pattern.
    return match ? new RegExp(match[1] ?? "", match[2]) : new RegExp(source);
  } catch {
    return null;
  }
}

interface RealDebridFile {
  id: number;
  path: string;
  bytes: number;
  selected: number;
}

interface RealDebridTorrent {
  id: string;
  filename?: string;
  original_filename?: string;
  hash?: string;
  bytes?: number;
  original_bytes?: number;
  progress?: number;
  status: string;
  speed?: number;
  seeders?: number;
  files?: RealDebridFile[];
  links?: string[];
}

interface RealDebridTorrentListItem {
  id: string;
  filename?: string;
  original_filename?: string;
  hash?: string;
  bytes?: number;
  progress?: number;
  status: string;
  speed?: number;
  seeders?: number;
}

interface RealDebridUnrestrictedLink {
  download: string;
  filename?: string;
  filesize?: number;
}

interface StagedFile {
  name: string;
  size: number;
  path: string;
}

interface StagingTask {
  state: "copying" | "completed" | "failed";
  torrent: RealDebridTorrent;
  folderName: string;
  stagingDirectory: string;
  rootDirectory: string;
  files: StagedFile[];
  downloaded: number;
  total: number;
  speed: number;
  startedAt: number;
  lastSampleAt: number;
  lastSampleBytes: number;
  error?: string;
  errorI18n?: ServiceMessageDescriptor | undefined;
  controller: AbortController;
}

const stagingTasks = new Map<string, StagingTask>();
const recentTorrentCache = new Map<
  string,
  { torrent: RealDebridTorrentListItem | RealDebridTorrent; fetchedAt: number }
>();
const TORRENT_STATUS_CACHE_MS = 90 * 1000;
const MAX_STAGING_FILES = 100;
const TERMINAL_ERRORS = new Map<string, ServiceMessageFragment>([
  ["magnet_error", serviceMessage("service.realdebrid_magnet_unreadable", {})],
  ["error", serviceMessage("service.realdebrid_torrent_incomplete", {})],
  ["virus", serviceMessage("service.realdebrid_torrent_unsafe", {})],
  ["dead", serviceMessage("service.realdebrid_torrent_unavailable", {})],
]);

const taskKey = (downloaderId: string, torrentId: string) => `${downloaderId}:${torrentId}`;

const isContained = (candidate: string, root: string) =>
  candidate === root || candidate.startsWith(`${root}${path.sep}`);

const safePathSegment = (value: string, fallback = "file") => {
  const cleaned = Array.from(value.normalize("NFC"), (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return /[\\/:*?"<>|]/.test(character) || codePoint < 0x20 || codePoint === 0x7f
      ? "_"
      : character;
  })
    .join("")
    .replace(/\.{2,}/g, "_")
    .trim()
    .replace(/[. ]+$/g, "")
    .slice(0, 180);
  return cleaned || fallback;
};

const getStagingFolderName = (torrent: RealDebridTorrent) =>
  `${safePathSegment(torrent.original_filename || torrent.filename || `game-${torrent.id}`, "game")}-${safePathSegment(torrent.id)}`;

const torrentStatus = (value: string): DownloadStatus["status"] =>
  TERMINAL_ERRORS.has(value)
    ? "error"
    : value === "downloaded"
      ? "downloading"
      : value === "queued"
        ? "paused"
        : "downloading";

export class RealDebridClient implements DownloaderClient {
  private readonly downloader: Downloader;

  constructor(downloader: Downloader) {
    this.downloader = downloader;
  }

  async expandLinks(links: string[], containerFile?: Buffer): Promise<string[]> {
    const expanded: string[] = [];
    const add = (link: string) => {
      if (!expanded.includes(link)) expanded.push(link);
    };
    if (links.length > 0) {
      if (!cachedFolderPatterns || Date.now() - cachedFolderPatterns.at > 60 * 60 * 1000) {
        const patterns = await this.request<string[]>("/hosts/regexFolder").catch(() => []);
        cachedFolderPatterns = {
          at: Date.now(),
          patterns: patterns
            .map(parseFolderPattern)
            .filter((item): item is RegExp => item !== null),
        };
      }
      for (const link of links) {
        if (cachedFolderPatterns.patterns.some((pattern) => pattern.test(link))) {
          const inner = await this.request<string[]>("/unrestrict/folder", {
            method: "POST",
            form: new URLSearchParams({ link }),
          });
          inner.forEach(add);
        } else add(link);
      }
    }
    if (containerFile?.length) {
      const token = await getRealDebridAccessToken(this.downloader);
      const url = `${REAL_DEBRID_API_URL}/unrestrict/containerFile`;
      const response = await safeFetch(url, {
        method: "PUT",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream" },
        body: new Uint8Array(containerFile),
        timeoutMs: 15000,
        requireHttps: true,
      });
      if (!response.ok) throw new Error("Real-Debrid could not read the link container");
      ((await response.json()) as string[]).forEach(add);
    }
    if (expanded.length > DDL_MAX_LINKS)
      throw new Error(`Too many links; limit is ${DDL_MAX_LINKS}`);
    return expanded;
  }

  async checkLinks(links: string[]): Promise<DdlLinkCheck[]> {
    const results: DdlLinkCheck[] = [];
    for (const link of links.slice(0, DDL_MAX_LINKS)) {
      try {
        const info = await this.request<{
          host?: string;
          filename?: string;
          filesize?: number;
          supported?: number;
        }>("/unrestrict/check", {
          method: "POST",
          form: new URLSearchParams({ link }),
          rateLimitRetries: 2,
        });
        const supported = info.supported !== 0;
        results.push({
          link,
          supported,
          host: info.host,
          filename: info.filename,
          filesize: info.filesize,
          ...(!supported
            ? {
                error: serviceMessage("service.realdebrid_provider_error", {
                  error: "Link is not supported",
                }).message,
              }
            : {}),
        });
      } catch (error) {
        results.push({ link, supported: false, error: getErrorMessage(error) });
      }
    }
    return results;
  }

  addLinks(input: AddLinksInput): Promise<DownloadResult> {
    const root = this.downloader.downloadPath;
    if (!root || !path.isAbsolute(root))
      return Promise.resolve({
        success: false,
        message: "Configure an absolute staging path first",
      });
    return registerDdlJob(this.downloader, input, {
      label: "Real-Debrid",
      start: (ddl) => this.startDdlJob(ddl),
    });
  }

  private async request<T>(
    endpoint: string,
    options: {
      method?: string;
      form?: URLSearchParams;
      timeoutMs?: number;
      /** Retry only explicitly idempotent provider checks after HTTP 429. */
      rateLimitRetries?: number;
    } = {}
  ): Promise<T> {
    const token = await getRealDebridAccessToken(this.downloader);
    let response: Response;
    for (let attempt = 0; ; attempt++) {
      response = await safeFetch(`${REAL_DEBRID_API_URL}${endpoint}`, {
        method: options.method ?? "GET",
        headers: {
          authorization: `Bearer ${token}`,
          ...(options.form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
        },
        ...(options.form ? { body: options.form.toString() } : {}),
        timeoutMs: options.timeoutMs ?? 15000,
        requireHttps: true,
      });
      if (response.status !== 429 || attempt >= (options.rateLimitRetries ?? 0)) break;
      const retryAfter = Number(response.headers.get("retry-after"));
      const delayMs = Number.isFinite(retryAfter)
        ? Math.min(5_000, Math.max(100, retryAfter * 1000))
        : 250 * 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Real-Debrid HTTP 404");
      }
      let reason = serviceMessage("service.realdebrid_request_failed", {});
      try {
        const payload = (await response.json()) as { error?: unknown; error_code?: unknown };
        if (typeof payload.error === "string" && payload.error.length < 160) {
          reason = serviceMessage("service.realdebrid_provider_error", { error: payload.error });
        }
      } catch {
        // Keep the generic message for non-JSON API errors.
      }
      throw new ServiceMessageError(reason.messageKey, reason.messageValues);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async getTorrent(id: string): Promise<RealDebridTorrent | null> {
    try {
      return await this.request<RealDebridTorrent>(`/torrents/info/${encodeURIComponent(id)}`);
    } catch (error) {
      if (error instanceof Error && /not found|unknown ressource|\b404\b/i.test(error.message)) {
        return null;
      }
      throw error;
    }
  }

  async testConnection(): Promise<DownloaderActionResult> {
    if (!this.downloader.downloadPath || !path.isAbsolute(this.downloader.downloadPath)) {
      return {
        success: false,
        ...serviceMessage("service.realdebrid_local_staging_path_required", {}),
      };
    }
    try {
      const user = await this.request<{ username?: string; type?: string }>("/user");
      return {
        success: true,
        ...(user.username
          ? serviceMessage("service.realdebrid_connected_user", {
              username: user.username,
              path: String(this.downloader.downloadPath),
            })
          : serviceMessage("service.realdebrid_connected", {
              path: String(this.downloader.downloadPath),
            })),
      };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("service.realdebrid_connect_failed", {}));
    }
  }

  async logVersionInfo(): Promise<void> {
    try {
      const user = await this.request<{ username?: string; type?: string }>("/user");
      downloadersLogger.info(
        { downloaderId: this.downloader.id, accountType: user.type },
        "Connected to Real-Debrid"
      );
    } catch (error) {
      downloadersLogger.warn(
        { downloaderId: this.downloader.id, error },
        "Real-Debrid account probe failed"
      );
    }
  }

  async addDownload(request: DownloadRequest): Promise<DownloadResult> {
    if (!this.downloader.downloadPath || !path.isAbsolute(this.downloader.downloadPath)) {
      return {
        success: false,
        ...serviceMessage("service.realdebrid_local_staging_path_add_required", {}),
      };
    }
    try {
      let added: { id: string };
      if (request.url.toLowerCase().startsWith("magnet:?")) {
        added = await this.request<{ id: string }>("/torrents/addMagnet", {
          method: "POST",
          form: new URLSearchParams({ magnet: request.url }),
        });
      } else {
        const fetched = await fetchWithMagnetDetection(request.url);
        if (fetched.magnetLink) {
          added = await this.request<{ id: string }>("/torrents/addMagnet", {
            method: "POST",
            form: new URLSearchParams({ magnet: fetched.magnetLink }),
          });
        } else if (fetched.response?.ok && fetched.response.body) {
          added = await this.addTorrentFile(fetched.response);
        } else {
          return {
            success: false,
            ...serviceMessage("service.realdebrid_indexer_result_unusable", {}),
          };
        }
      }
      if (!added?.id) throw new ServiceMessageError("service.realdebrid_remote_id_missing", {});
      const info = await this.getTorrent(added.id).catch(() => null);
      if (info?.status === "waiting_files_selection") {
        await this.selectAllFiles(added.id);
      }
      return { success: true, id: added.id, ...serviceMessage("service.realdebrid_sent", {}) };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("service.realdebrid_add_failed", {}));
    }
  }

  private async addTorrentFile(response: Response): Promise<{ id: string }> {
    const announcedSize = Number(response.headers.get("content-length"));
    const maxTorrentFileBytes = 10 * 1024 * 1024;
    if (Number.isFinite(announcedSize) && announcedSize > maxTorrentFileBytes) {
      throw new ServiceMessageError("service.realdebrid_indexer_torrent_too_large", {});
    }
    const reader = response.body!.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxTorrentFileBytes) {
        await reader.cancel();
        throw new ServiceMessageError("service.realdebrid_indexer_torrent_too_large", {});
      }
      chunks.push(value);
    }
    const torrentBytes = new Uint8Array(totalBytes);
    let torrentOffset = 0;
    for (const chunk of chunks) {
      torrentBytes.set(chunk, torrentOffset);
      torrentOffset += chunk.byteLength;
    }
    const torrentFile = new Blob([torrentBytes.buffer], { type: "application/x-bittorrent" });
    const form = new FormData();
    form.append("file", torrentFile, "questarr-release.torrent");
    const token = await getRealDebridAccessToken(this.downloader);
    const upload = await safeFetch(`${REAL_DEBRID_API_URL}/torrents/addTorrent`, {
      method: "PUT",
      headers: { authorization: `Bearer ${token}` },
      body: form,
      timeoutMs: 30000,
      requireHttps: true,
    });
    if (!upload.ok) {
      throw new ServiceMessageError("service.realdebrid_indexer_torrent_rejected", {});
    }
    return (await upload.json()) as { id: string };
  }

  private async selectAllFiles(id: string): Promise<void> {
    const form = new URLSearchParams({ files: "all" });
    await this.request<void>(`/torrents/selectFiles/${encodeURIComponent(id)}`, {
      method: "POST",
      form,
    });
  }

  private asStatus(torrent: RealDebridTorrentListItem | RealDebridTorrent): DownloadStatus {
    const key = taskKey(this.downloader.id, torrent.id);
    const task = stagingTasks.get(key);
    if (task?.state === "completed") {
      return {
        id: torrent.id,
        name: torrent.original_filename || torrent.filename || task.folderName,
        downloadType: "torrent",
        status: "completed",
        progress: 100,
        size: task.total,
        downloaded: task.total,
        downloadSpeed: 0,
        category: this.downloader.category ?? undefined,
        trackedByQuestarr: true,
      };
    }
    if (task?.state === "failed") {
      const fallback = serviceMessage("service.realdebrid_files_copy_failed", {});
      return {
        id: torrent.id,
        name: torrent.original_filename || torrent.filename || "Real-Debrid download",
        downloadType: "torrent",
        status: "error",
        progress: Number(torrent.progress) || 0,
        error: task.error || fallback.message,
        errorI18n: task.error ? task.errorI18n : parseServiceMessageDescriptor(fallback),
        category: this.downloader.category ?? undefined,
        trackedByQuestarr: true,
      };
    }
    if (task?.state === "copying") {
      return {
        id: torrent.id,
        name: torrent.original_filename || torrent.filename || task.folderName,
        downloadType: "torrent",
        status: "downloading",
        progress:
          task.total > 0 ? Math.min(99, Math.floor((task.downloaded / task.total) * 100)) : 0,
        size: task.total,
        downloaded: task.downloaded,
        downloadSpeed: task.speed,
        category: this.downloader.category ?? undefined,
        trackedByQuestarr: true,
      };
    }
    const terminalError = TERMINAL_ERRORS.get(torrent.status);
    return {
      id: torrent.id,
      name: torrent.original_filename || torrent.filename || `Real-Debrid torrent ${torrent.id}`,
      downloadType: "torrent",
      status: torrentStatus(torrent.status),
      // The cloud copy may finish before QuestarrNG's local staging copy.
      // Reserve completion for files that are present in the local library.
      progress:
        torrent.status === "downloaded"
          ? 99
          : Math.max(0, Math.min(100, Number(torrent.progress) || 0)),
      downloadSpeed: Number(torrent.speed) || 0,
      size: Number(torrent.bytes) || undefined,
      seeders: Number(torrent.seeders) || undefined,
      error: terminalError?.message,
      errorI18n: parseServiceMessageDescriptor(terminalError),
      category: this.downloader.category ?? undefined,
    };
  }

  async getDownloadStatus(
    id: string,
    _options?: { throwOnError?: boolean }
  ): Promise<DownloadStatus | null> {
    if (isDdlJobId(id)) {
      const ddl = await storage.getDdlJob(id);
      return ddl ? this.ddlStatus(ddl, await this.isTracked(id)) : null;
    }
    // A caller-supplied ID must not make Questarr inspect or stage somebody else's
    // cloud torrent. The list path also filters to this exact local ownership set.
    if (!(await this.isTracked(id))) return null;
    const key = taskKey(this.downloader.id, id);
    const task = stagingTasks.get(key);
    if (task) {
      return this.asStatus(task.torrent);
    }
    const cached = recentTorrentCache.get(key);
    let torrent =
      cached && Date.now() - cached.fetchedAt < TORRENT_STATUS_CACHE_MS
        ? cached.torrent
        : await this.getTorrent(id);
    if (!torrent) return null;
    if (torrent.status === "waiting_files_selection") {
      await this.selectAllFiles(id);
      torrent = { ...torrent, status: "downloading", progress: 0 };
      recentTorrentCache.set(key, { torrent, fetchedAt: Date.now() });
      return this.asStatus(torrent);
    }
    if (torrent.status === "downloaded") {
      // The list endpoint omits selected file paths and links, so fetch the
      // detail endpoint once when cloud acquisition finishes. StagingTask then
      // keeps this snapshot while the potentially long local copy runs.
      if (
        !Array.isArray((torrent as RealDebridTorrent).files) ||
        !Array.isArray((torrent as RealDebridTorrent).links)
      ) {
        torrent = (await this.getTorrent(id)) ?? torrent;
      }
      const detailedTorrent = torrent as RealDebridTorrent;
      if (Array.isArray(detailedTorrent.files) && Array.isArray(detailedTorrent.links)) {
        this.startStaging(detailedTorrent);
      } else {
        return this.asStatus({
          ...torrent,
          status: "downloading",
          progress: Math.min(99, Number(torrent.progress) || 0),
        });
      }
      return this.asStatus(torrent);
    }
    return this.asStatus(torrent);
  }

  async getDownloadDetails(id: string): Promise<DownloadDetails | null> {
    if (isDdlJobId(id)) {
      const ddl = await storage.getDdlJob(id);
      return ddl ? this.ddlDetails(ddl, await this.isTracked(id)) : null;
    }
    const task = stagingTasks.get(taskKey(this.downloader.id, id));
    if (!task || task.state !== "completed") return null;
    const oneFile = task.files.length === 1;
    const details: DownloadDetails = {
      id,
      name: oneFile ? task.files[0]!.name : task.folderName,
      downloadType: "torrent",
      status: "completed",
      progress: 100,
      size: task.total,
      downloaded: task.total,
      downloadSpeed: 0,
      category: this.downloader.category ?? undefined,
      trackedByQuestarr: true,
      downloadDir: oneFile ? task.stagingDirectory : task.rootDirectory,
      files: task.files.map((file) => ({
        name: file.name,
        size: file.size,
        progress: 100,
        priority: "normal",
        wanted: true,
      })),
      filesSupport: "supported",
      trackers: [],
    };
    return details;
  }

  async getAllDownloads(): Promise<DownloadStatus[]> {
    const torrents = await this.request<RealDebridTorrentListItem[]>("/torrents?limit=5000");
    const trackedIds = new Set(
      (await storage.getDownloadingGameDownloads())
        .filter((download) => download.downloaderId === this.downloader.id)
        .map((download) => download.downloadHash.toLowerCase())
    );
    const ddlJobs = await storage.getDdlJobsByDownloader(this.downloader.id);
    return [
      ...(Array.isArray(torrents) ? torrents : [])
        .filter((torrent) => trackedIds.has(torrent.id.toLowerCase()))
        .map((torrent) => {
          recentTorrentCache.set(taskKey(this.downloader.id, torrent.id), {
            torrent,
            fetchedAt: Date.now(),
          });
          return this.asStatus(torrent);
        }),
      ...(await Promise.all(ddlJobs.map((job) => this.ddlStatus(job, trackedIds.has(job.id))))),
    ];
  }

  private isTracked(id: string): Promise<boolean> {
    return trackedDownloadIds(this.downloader.id).then((ids) => ids.has(id));
  }

  private stagingDir(id: string): string {
    const root = path.resolve(this.downloader.downloadPath ?? ".");
    if (!/^ddl[a-f0-9]{32}$/.test(id)) {
      throw new Error("Unsafe Real-Debrid staging job identifier");
    }
    const resolved = path.resolve(root, id);
    const relative = path.relative(root, resolved);
    if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
      throw new Error("Unsafe Real-Debrid staging job path");
    }
    return resolved;
  }

  private startDdlJob(ddl: DdlJob): StagingJob {
    const root = this.downloader.downloadPath;
    if (!root || !path.isAbsolute(root))
      throw new Error("Configure an absolute staging path first");
    const dir = this.stagingDir(ddl.id);
    const staging = beginStagingJob({
      downloaderId: this.downloader.id,
      id: ddl.id,
      bytesTotal: 0,
      label: "Real-Debrid",
      run: async (job) => {
        await fs.mkdir(root, { recursive: true });
        const rootInfo = await fs.lstat(root);
        if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory())
          throw new Error("Unsafe Real-Debrid staging root");
        const rootReal = await fs.realpath(root);
        await fs.mkdir(dir, { recursive: true });
        const dirInfo = await fs.lstat(dir);
        if (
          dirInfo.isSymbolicLink() ||
          !dirInfo.isDirectory() ||
          !isContained(await fs.realpath(dir), rootReal)
        ) {
          throw new Error("Unsafe Real-Debrid direct-download directory");
        }
        await stageDdlParts({
          ddl,
          dir,
          downloaderId: this.downloader.id,
          job,
          caps: getHosterCaps(this.downloader.settings),
          prepare: async (link) => {
            const file = await this.request<RealDebridUnrestrictedLink>("/unrestrict/link", {
              method: "POST",
              form: new URLSearchParams({ link }),
            });
            const size = Math.max(0, Number(file.filesize) || 0);
            return {
              filename: file.filename ?? "download",
              size,
              save: (target, targetDir) =>
                copyRemoteFile(
                  { url: file.download, size, label: file.filename ?? "download" },
                  target,
                  targetDir,
                  job
                ),
            };
          },
        });
      },
    });
    return staging;
  }

  private ddlStatus(ddl: DdlJob, tracked = true): Promise<DownloadStatus> {
    return ddlJobStatus({
      downloader: this.downloader,
      ddl,
      dir: this.stagingDir(ddl.id),
      tracked,
      start: () => this.startDdlJob(ddl),
    });
  }

  private async ddlDetails(ddl: DdlJob, tracked = true): Promise<DownloadDetails> {
    return ddlJobDetails(await this.ddlStatus(ddl, tracked), ddl, this.stagingDir(ddl.id));
  }

  async pauseDownload(_id: string): Promise<DownloaderActionResult> {
    return {
      success: false,
      ...serviceMessage("service.realdebrid_pause_unsupported", {}),
    };
  }

  async resumeDownload(_id: string): Promise<DownloaderActionResult> {
    return {
      success: false,
      ...serviceMessage("service.realdebrid_resume_unsupported", {}),
    };
  }

  async removeDownload(id: string, deleteFiles = false): Promise<DownloaderActionResult> {
    if (isDdlJobId(id)) {
      stagingJobs.get(jobKey(this.downloader.id, id))?.abort.abort();
      await storage.deleteDdlJob(id);
      if (deleteFiles && this.downloader.downloadPath) {
        const root = path.resolve(this.downloader.downloadPath);
        const dir = this.stagingDir(id);
        if (path.dirname(dir) !== root)
          throw new Error("Refusing to remove a path outside the staging root");
        const info = await fs.lstat(dir).catch(() => null);
        if (info?.isSymbolicLink())
          throw new Error("Refusing to remove a symbolic-link staging directory");
        if (info) await fs.rm(dir, { recursive: true, force: true });
      }
      return { success: true, message: "Direct-download job removed" };
    }
    const key = taskKey(this.downloader.id, id);
    const task = stagingTasks.get(key);
    task?.controller.abort();
    let stagingDirectory = task?.stagingDirectory;
    if (deleteFiles && !stagingDirectory && this.downloader.downloadPath) {
      const torrent = await this.getTorrent(id).catch(() => null);
      if (torrent) {
        stagingDirectory = path.resolve(
          this.downloader.downloadPath,
          getStagingFolderName(torrent)
        );
      }
    }
    let remoteRemoved = false;
    try {
      await this.request<void>(`/torrents/delete/${encodeURIComponent(id)}`, { method: "DELETE" });
      remoteRemoved = true;
      if (deleteFiles && stagingDirectory && this.downloader.downloadPath) {
        const stageInfo = await fs.lstat(stagingDirectory).catch(() => null);
        if (stageInfo?.isSymbolicLink()) {
          throw new ServiceMessageError("service.realdebrid_staging_symlink_removal_refused", {});
        }
        if (stageInfo) {
          const rootDirectory = path.resolve(this.downloader.downloadPath);
          if (path.dirname(stagingDirectory) !== rootDirectory) {
            throw new ServiceMessageError("service.realdebrid_staging_outside_configured_path", {});
          }
          const rootRealPath = await fs.realpath(rootDirectory);
          const stagingRealPath = await fs.realpath(stagingDirectory);
          if (!isContained(stagingRealPath, rootRealPath)) {
            throw new ServiceMessageError("service.realdebrid_staging_outside_configured_path", {});
          }
          await fs.rm(stagingRealPath, { recursive: true, force: true });
        }
      }
      stagingTasks.delete(key);
      recentTorrentCache.delete(key);
      return {
        success: true,
        ...(deleteFiles && stagingDirectory
          ? serviceMessage("service.realdebrid_removed_with_staged_files", {})
          : serviceMessage("service.realdebrid_removed_staged_files_kept", {})),
      };
    } catch (error) {
      if (task) {
        task.state = "failed";
        const stopped = remoteRemoved
          ? serviceMessage("service.realdebrid_local_cleanup_needed", {})
          : serviceMessage("service.realdebrid_local_copy_stopped", {});
        task.error = stopped.message;
        task.errorI18n = parseServiceMessageDescriptor(stopped);
      }
      if (!remoteRemoved)
        return serviceErrorResult(error, serviceMessage("service.realdebrid_remove_failed", {}));
      return {
        success: false,
        ...(error instanceof Error
          ? serviceMessage("service.realdebrid_removed_staged_removal_failed_detail", {
              error: serviceErrorValue(error),
            })
          : serviceMessage("service.realdebrid_removed_staged_removal_failed", {})),
      };
    }
  }

  async getFreeSpace(): Promise<number> {
    if (!this.downloader.downloadPath) return 0;
    try {
      const stats = await fs.statfs(this.downloader.downloadPath);
      return Number(stats.bavail) * Number(stats.bsize);
    } catch {
      return 0;
    }
  }

  async findTorrentByTag(_tag: string): Promise<string | null> {
    return null;
  }

  private startStaging(torrent: RealDebridTorrent): void {
    const key = taskKey(this.downloader.id, torrent.id);
    const existing = stagingTasks.get(key);
    if (existing && existing.state !== "failed") return;

    const folderName = getStagingFolderName(torrent);
    const stagingDirectory = path.resolve(this.downloader.downloadPath!, folderName);
    const task: StagingTask = {
      state: "copying",
      torrent,
      folderName,
      stagingDirectory,
      rootDirectory: path.resolve(this.downloader.downloadPath!),
      files: [],
      downloaded: 0,
      total: Math.max(0, Number(torrent.bytes) || 0),
      speed: 0,
      startedAt: Date.now(),
      lastSampleAt: Date.now(),
      lastSampleBytes: 0,
      controller: new AbortController(),
    };
    stagingTasks.set(key, task);
    void this.stageTorrent(torrent, task).catch((error: unknown) => {
      if (task.controller.signal.aborted) return;
      task.state = "failed";
      const value =
        error instanceof Error
          ? serviceErrorValue(error)
          : serviceMessage("service.realdebrid_staging_failed", {});
      task.error = typeof value === "string" ? value : value.message;
      task.errorI18n = typeof value === "string" ? undefined : parseServiceMessageDescriptor(value);
      downloadersLogger.error(
        { downloaderId: this.downloader.id, torrentId: torrent.id, error },
        "Could not copy Real-Debrid torrent into the local import staging area"
      );
    });
  }

  private async stageTorrent(torrent: RealDebridTorrent, task: StagingTask): Promise<void> {
    const files = (torrent.files ?? []).filter((file) => file.selected === 1);
    const links = torrent.links ?? [];
    if (files.length === 0 || links.length !== files.length) {
      throw new ServiceMessageError("service.realdebrid_selected_files_missing", {});
    }
    if (files.length > MAX_STAGING_FILES) {
      throw new ServiceMessageError("service.realdebrid_selected_files_limit", {
        limit: MAX_STAGING_FILES,
      });
    }

    await fs.mkdir(task.rootDirectory, { recursive: true });
    const rootRealPath = await fs.realpath(task.rootDirectory);
    await fs.mkdir(task.stagingDirectory, { recursive: true });
    const stagingInfo = await fs.lstat(task.stagingDirectory);
    if (stagingInfo.isSymbolicLink() || !stagingInfo.isDirectory()) {
      throw new ServiceMessageError("service.realdebrid_staging_directory_unsafe", {});
    }
    const stagingRealPath = await fs.realpath(task.stagingDirectory);
    if (!isContained(stagingRealPath, rootRealPath)) {
      throw new ServiceMessageError("service.realdebrid_staging_directory_escaped", {});
    }

    task.total = files.reduce((sum, file) => sum + Math.max(0, Number(file.bytes) || 0), 0);
    task.files = [];
    task.downloaded = 0;
    const relativePaths = resolveStagedPaths(
      files.map((file) => this.safeTorrentRelativePath(file.path)),
      "Real-Debrid"
    );
    for (let index = 0; index < files.length; index++) {
      const file = files[index]!;
      const link = links[index];
      if (!link) throw new ServiceMessageError("service.realdebrid_file_link_list_incomplete", {});
      const relativeName = relativePaths[index]!.join(path.sep);
      const destination = path.resolve(stagingRealPath, relativeName);
      if (!isContained(destination, stagingRealPath)) {
        throw new ServiceMessageError("service.realdebrid_file_path_escaped", {});
      }
      await fs.mkdir(path.dirname(destination), { recursive: true });
      const parentRealPath = await fs.realpath(path.dirname(destination));
      if (!isContained(parentRealPath, stagingRealPath)) {
        throw new ServiceMessageError("service.realdebrid_directory_escaped", {});
      }
      const unrestricted = await this.request<RealDebridUnrestrictedLink>("/unrestrict/link", {
        method: "POST",
        form: new URLSearchParams({ link }),
      });
      const size = Math.max(0, Number(file.bytes) || Number(unrestricted.filesize) || 0);
      await this.copyFile(unrestricted.download, destination, size, task);
      const stat = await fs.stat(destination);
      if (!stat.isFile() || (size > 0 && stat.size !== size)) {
        throw new ServiceMessageError("service.realdebrid_copied_file_unexpected_size", {
          file: path.basename(destination),
        });
      }
      task.files.push({
        name: relativeName.split(path.sep).join("/"),
        size: stat.size,
        path: destination,
      });
    }
    task.downloaded = task.total || task.downloaded;
    task.state = "completed";
    task.speed = 0;
  }

  private safeTorrentRelativePath(rawPath: string): string {
    const normalized = path.posix.normalize(rawPath.normalize("NFC").replace(/\\/g, "/"));
    const relative = normalized.replace(/^\/+/, "");
    const segments = relative.split("/");
    if (!relative || segments.some((segment) => !segment || segment === ".." || segment === ".")) {
      throw new ServiceMessageError("service.realdebrid_unsafe_torrent_file_path", {});
    }
    return segments.map((segment) => safePathSegment(segment)).join(path.sep);
  }

  private async copyFile(
    rawUrl: string,
    destination: string,
    expectedSize: number,
    task: StagingTask
  ): Promise<void> {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:")
      throw new ServiceMessageError("service.realdebrid_file_url_not_https", {});
    const finalStat = await fs.lstat(destination).catch(() => null);
    if (finalStat?.isSymbolicLink())
      throw new ServiceMessageError("service.realdebrid_staged_file_symlink", {});
    if (finalStat && !finalStat.isFile())
      throw new ServiceMessageError("service.realdebrid_staged_file_not_regular", {});
    if (finalStat?.isFile() && expectedSize > 0 && finalStat.size === expectedSize) {
      task.downloaded += finalStat.size;
      return;
    }

    const partialPath = `${destination}.part`;
    const partialStat = await fs.lstat(partialPath).catch(() => null);
    if (partialStat?.isSymbolicLink())
      throw new ServiceMessageError("service.realdebrid_partial_staged_file_symlink", {});
    let offset = partialStat?.isFile() ? partialStat.size : 0;
    if (expectedSize > 0 && offset >= expectedSize) {
      await fs.rm(partialPath, { force: true });
      offset = 0;
    }
    const response = await safeFetch(url.toString(), {
      ...(offset > 0 ? { headers: { range: `bytes=${offset}-` } } : {}),
      timeoutMs: 0,
      maxRedirects: 5,
      requireHttps: true,
      signal: task.controller.signal,
    });
    if (!response.ok || !response.body) {
      throw new ServiceMessageError("service.realdebrid_file_stream_failed", {});
    }
    const append = offset > 0 && response.status === 206;
    if (!append) {
      offset = 0;
      await fs.rm(partialPath, { force: true });
    }
    const openFlags = fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_NOFOLLOW;
    const handle = await fs.open(
      partialPath,
      openFlags | (append ? fsConstants.O_APPEND : fsConstants.O_TRUNC),
      0o600
    );
    const start = Date.now();
    const before = task.downloaded;
    const bodyReader = response.body.getReader();
    const reader = Readable.from(
      (async function* () {
        try {
          while (true) {
            const { done, value } = await bodyReader.read();
            if (done) return;
            if (value) yield Buffer.from(value);
          }
        } finally {
          bodyReader.releaseLock();
        }
      })()
    );
    reader.on("data", (chunk: Buffer) => {
      task.downloaded = before + offset + chunk.length;
      const elapsed = Math.max(1, Date.now() - start);
      task.speed = Math.round(((task.downloaded - before) * 1000) / elapsed);
      task.lastSampleAt = Date.now();
      task.lastSampleBytes = task.downloaded;
    });
    try {
      await pipeline(reader, createWriteStream(partialPath, { fd: handle.fd, autoClose: false }));
    } finally {
      await handle.close().catch(() => undefined);
    }
    const partialAfter = await fs.stat(partialPath);
    if (expectedSize > 0 && partialAfter.size !== expectedSize) {
      throw new ServiceMessageError("service.realdebrid_copied_bytes", {
        actual: partialAfter.size,
        expected: expectedSize,
      });
    }
    await fs.rename(partialPath, destination);
    task.downloaded = before + partialAfter.size;
  }
}
