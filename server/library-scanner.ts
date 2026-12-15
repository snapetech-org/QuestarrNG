// Library scanner: walks configured root folders looking for games that are
// already on disk but not yet tracked in Questarr (an older library, a
// secondary drive, a GameVault-style flat folder of installers). This is a
// discovery source only — it never touches the configured library root or
// the normal download-import pipeline.
//
// Design:
// - Every immediate child of a root folder (directory or standalone file) is
//   treated as one game candidate. We do not recurse looking for nested
//   games, so DLC/extras subfolders don't get mistaken for separate titles.
// - Matching against IGDB is deliberately conservative: only a strong match
//   is auto-linked. Everything else is queued as "unmatched" for the user to
//   resolve manually.
// - A matched game is created with `libraryPath` pointing at the discovered
//   folder, outside the configured library root. The existing delete-game
//   safety check (routes.ts) already refuses to delete files outside the
//   library root, so these discovered files are never touched by that flow.

import fs from "node:fs";
import path from "node:path";
import { storage } from "./storage.js";
import { igdbClient, type IGDBGame } from "./igdb.js";
import { normalizeTitle, cleanReleaseName } from "../shared/title-utils.js";
import { categorizeDownload } from "../shared/download-categorizer.js";
import { igdbLogger, routesLogger } from "./logger.js";
import { notifyUser } from "./socket.js";
import type { InsertGame, InsertGameFile, GameFileCategory } from "../shared/schema.js";
import { isUserCuratedGameStatus } from "../shared/schema.js";
import { isStrictlyInside } from "./root-folders.js";

import {
  ServiceMessageError,
  persistedServiceMessage,
  serviceErrorMetadata,
} from "../shared/service-messages.js";

// ---------- Types ----------

export interface ScanProgress {
  rootFolderId: string;
  rootFolderPath: string;
  startedAt: string;
  finishedAt?: string;
  // "queued": waiting behind another scan in the same batch or a requested rescan.
  status: "queued" | "running" | "completed" | "failed";
  totalCandidates: number;
  processedCandidates: number;
  matched: number;
  unmatched: number;
  errors: number;
  currentCandidate?: string | undefined;
  errorMessage?: string;
  errorMessageI18n?: string | null;
}

export interface UnmatchedEntry {
  rootFolderId: string;
  rootFolderPath: string;
  folderName: string; // relative to the root folder (the leaf)
  absolutePath: string;
  candidates: Array<{
    igdbId: number;
    name: string;
    releaseYear: number | null;
    coverUrl: string | null;
  }>;
}

interface FolderCandidate {
  folderName: string;
  absolutePath: string;
  // A standalone file (e.g. `/games/Witcher 3.iso`) is treated as the game
  // itself rather than recursed into.
  isFile?: boolean;
  fileSize?: number;
}

// Extensions we never index as game assets (nfo/checksums/artwork/etc).
const IGNORED_EXTS = new Set([
  ".nfo",
  ".txt",
  ".md5",
  ".sha1",
  ".sfv",
  ".url",
  ".html",
  ".htm",
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".bmp",
  ".webp",
]);

function isIgnoredFile(filename: string): boolean {
  return IGNORED_EXTS.has(path.extname(filename).toLowerCase());
}

// ---------- Progress store (in-memory; scans are a foreground, single-instance operation) ----------

const progressByFolder = new Map<string, ScanProgress>();
const unmatchedByFolder = new Map<string, UnmatchedEntry[]>();
const activeScans = new Set<string>();
const scanOwnersByFolder = new Map<string, string>();
const processedCandidatesByFolder = new Map<string, Set<string>>();
const LIBRARY_SCAN_STATE_KEY = "library_scan_state_v1";
const INTERRUPTED_SCAN_MESSAGE = "Server restarted during this scan. Start a scan to resume.";
let scanStateHydration: Promise<void> | undefined;
let scanStateWriteQueue: Promise<void> = Promise.resolve();

async function hydrateScanState(): Promise<void> {
  if (!scanStateHydration) {
    scanStateHydration = (async () => {
      const raw = await storage.getSystemConfig(LIBRARY_SCAN_STATE_KEY);
      if (!raw) return;
      let saved: unknown;
      try {
        saved = JSON.parse(raw);
      } catch {
        routesLogger.warn("Ignoring malformed persisted library scan state");
        return;
      }
      if (!saved || typeof saved !== "object") return;
      const savedFolders = saved as { folders?: unknown };
      if (!Array.isArray(savedFolders.folders)) return;
      for (const rawFolder of savedFolders.folders) {
        if (!rawFolder || typeof rawFolder !== "object") continue;
        const folder = rawFolder as {
          progress?: unknown;
          userId?: unknown;
          unmatched?: unknown;
          processedCandidateNames?: unknown;
        };
        const progress = folder.progress as ScanProgress | undefined;
        if (
          !progress ||
          typeof progress.rootFolderId !== "string" ||
          typeof folder.userId !== "string" ||
          !["queued", "running", "completed", "failed"].includes(progress.status)
        ) {
          continue;
        }
        const rootFolderId = progress.rootFolderId;
        const hydrated = { ...progress };
        if (hydrated.status === "running" || hydrated.status === "queued") {
          hydrated.status = "failed";
          hydrated.finishedAt = new Date().toISOString();
          hydrated.currentCandidate = undefined;
          hydrated.errorMessage = INTERRUPTED_SCAN_MESSAGE;
        }
        progressByFolder.set(rootFolderId, hydrated);
        scanOwnersByFolder.set(rootFolderId, folder.userId);
        unmatchedByFolder.set(
          rootFolderId,
          Array.isArray(folder.unmatched) ? (folder.unmatched as UnmatchedEntry[]) : []
        );
        const processedNames = Array.isArray(folder.processedCandidateNames)
          ? folder.processedCandidateNames.filter(
              (name): name is string => typeof name === "string"
            )
          : [];
        processedCandidatesByFolder.set(rootFolderId, new Set(processedNames));
      }
      await persistScanState();
    })().catch((error) => {
      routesLogger.error({ error }, "failed to restore durable library scan state");
    });
  }
  await scanStateHydration;
}

function persistScanState(): Promise<void> {
  const snapshot = JSON.stringify({
    version: 1,
    folders: Array.from(progressByFolder.entries()).flatMap(([rootFolderId, progress]) => {
      const userId = scanOwnersByFolder.get(rootFolderId);
      if (!userId) return [];
      return [
        {
          progress,
          userId,
          unmatched: unmatchedByFolder.get(rootFolderId) ?? [],
          processedCandidateNames: Array.from(processedCandidatesByFolder.get(rootFolderId) ?? []),
        },
      ];
    }),
  });
  const write = () => storage.setSystemConfig(LIBRARY_SCAN_STATE_KEY, snapshot);
  scanStateWriteQueue = scanStateWriteQueue.then(write, write).catch((error) => {
    routesLogger.error({ error }, "failed to persist library scan state");
  });
  return scanStateWriteQueue;
}

function resumeScanProgress(
  previous: ScanProgress,
  status: "queued" | "running",
  startedAt?: string
): ScanProgress {
  const resumed: ScanProgress = {
    ...previous,
    status,
    ...(startedAt ? { startedAt } : {}),
  };
  delete resumed.finishedAt;
  delete resumed.errorMessage;
  resumed.currentCandidate = undefined;
  return resumed;
}

const progressOwnerBeforeQueued = new Map<string, string | undefined>();
// Root folders whose settings changed while a scan of them was running. The
// running scan captured the old path, so they get one more scan when it ends.
const rescanRequested = new Map<string, string>(); // rootFolderId -> userId
// What a "queued" entry replaced, restored if the queued scan never starts.
const progressBeforeQueued = new Map<string, ScanProgress | undefined>();

/**
 * Show a folder as waiting for its scan, so scan status never looks idle
 * between two folders of a batch or before a requested rescan starts.
 */
async function markQueued(
  rootFolderId: string,
  rootFolderPath: string,
  userId: string
): Promise<void> {
  const previous = progressByFolder.get(rootFolderId);
  if (previous?.status !== "queued") {
    progressBeforeQueued.set(rootFolderId, previous);
    progressOwnerBeforeQueued.set(rootFolderId, scanOwnersByFolder.get(rootFolderId));
  }
  scanOwnersByFolder.set(rootFolderId, userId);
  const canResume =
    previous?.status === "failed" &&
    previous.errorMessage === INTERRUPTED_SCAN_MESSAGE &&
    previous.rootFolderPath === rootFolderPath;
  if (!canResume) processedCandidatesByFolder.set(rootFolderId, new Set());
  const queued: ScanProgress =
    canResume && previous
      ? {
          ...resumeScanProgress(previous, "queued", new Date().toISOString()),
          rootFolderPath,
        }
      : {
          rootFolderId,
          rootFolderPath,
          startedAt: new Date().toISOString(),
          status: "queued",
          totalCandidates: 0,
          processedCandidates: 0,
          matched: 0,
          unmatched: 0,
          errors: 0,
        };
  progressByFolder.set(rootFolderId, queued);
  emitProgress(queued, userId);
  await persistScanState();
}

/** Put back what a "queued" entry replaced when its scan did not run. */
async function clearQueued(rootFolderId: string): Promise<void> {
  if (progressByFolder.get(rootFolderId)?.status !== "queued") return;
  const previous = progressBeforeQueued.get(rootFolderId);
  if (previous) progressByFolder.set(rootFolderId, previous);
  else progressByFolder.delete(rootFolderId);
  const previousOwner = progressOwnerBeforeQueued.get(rootFolderId);
  if (previousOwner) scanOwnersByFolder.set(rootFolderId, previousOwner);
  else scanOwnersByFolder.delete(rootFolderId);
  progressBeforeQueued.delete(rootFolderId);
  progressOwnerBeforeQueued.delete(rootFolderId);
  await persistScanState();
}

export function getAllScanProgress(): ScanProgress[] {
  return Array.from(progressByFolder.values());
}

export function getScanProgress(rootFolderId: string): ScanProgress | undefined {
  return progressByFolder.get(rootFolderId);
}

export async function getUserScanProgress(userId: string): Promise<ScanProgress[]> {
  await hydrateScanState();
  return Array.from(progressByFolder.values()).filter(
    (progress) => scanOwnersByFolder.get(progress.rootFolderId) === userId
  );
}

export function getAllUnmatched(): UnmatchedEntry[] {
  return Array.from(unmatchedByFolder.values()).flat();
}

export async function getUserUnmatched(userId: string): Promise<UnmatchedEntry[]> {
  await hydrateScanState();
  return Array.from(unmatchedByFolder.entries())
    .filter(([rootFolderId]) => scanOwnersByFolder.get(rootFolderId) === userId)
    .flatMap(([, entries]) => entries);
}

export function clearUnmatched(rootFolderId: string, folderName: string): void {
  const list = unmatchedByFolder.get(rootFolderId);
  if (!list) return;
  const filtered = list.filter((e) => e.folderName !== folderName);
  if (filtered.length === 0) {
    unmatchedByFolder.delete(rootFolderId);
  } else {
    unmatchedByFolder.set(rootFolderId, filtered);
  }
  void persistScanState();
}

/** Keep an unmatched library entry out of future scans until the user restores it. */
export async function ignoreUnmatchedFolder(
  rootFolderId: string,
  folderName: string,
  userId?: string
): Promise<void> {
  await hydrateScanState();
  if (userId && scanOwnersByFolder.get(rootFolderId) !== userId) {
    throw new ServiceMessageError("service.unmatched_entry_missing", {});
  }
  const entry = getUnmatchedEntry(rootFolderId, folderName);
  if (!entry) throw new ServiceMessageError("service.unmatched_entry_missing", {});
  await storage.addIgnoredScanFolder(rootFolderId, folderName);
  clearUnmatched(rootFolderId, folderName);
  const progress = progressByFolder.get(rootFolderId);
  if (progress) progress.unmatched = Math.max(0, progress.unmatched - 1);
  await persistScanState();
}

/**
 * Look up a specific queued unmatched entry. Used to resolve a client-supplied
 * `folderName` to a server-trusted `absolutePath` without ever joining
 * client input onto a filesystem path (see `matchUnmatchedFolder`).
 */
function getUnmatchedEntry(rootFolderId: string, folderName: string): UnmatchedEntry | undefined {
  return unmatchedByFolder.get(rootFolderId)?.find((e) => e.folderName === folderName);
}

function emitProgress(p: ScanProgress, userId: string) {
  notifyUser("library-scan-progress", p, userId);
}

// ---------- Folder listing ----------

async function listCandidates(rootPath: string): Promise<FolderCandidate[]> {
  const entries = await fs.promises.readdir(rootPath, { withFileTypes: true });
  const candidates: FolderCandidate[] = [];
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const abs = path.join(rootPath, e.name);
    if (e.isDirectory()) {
      candidates.push({ folderName: e.name, absolutePath: abs });
    } else if (e.isFile()) {
      if (isIgnoredFile(e.name)) continue;
      let size: number;
      try {
        const stat = await fs.promises.stat(abs);
        size = stat.size;
      } catch {
        continue; // Unreadable
      }
      candidates.push({
        // Keep the extension in the identity: two standalone files that
        // only differ by extension (e.g. "Game.iso" and "Game.zip") must
        // not collapse to the same folderName — that key is also what
        // getUnmatchedEntry/clearUnmatched use to disambiguate entries.
        folderName: e.name,
        absolutePath: abs,
        isFile: true,
        fileSize: size,
      });
    }
  }
  return candidates;
}

async function listFiles(
  folderAbsPath: string,
  maxDepth = 2
): Promise<Array<{ absolutePath: string; size: number }>> {
  const results: Array<{ absolutePath: string; size: number }> = [];
  async function walk(dir: string, depth: number) {
    if (depth > maxDepth) return;
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        await walk(abs, depth + 1);
      } else if (entry.isFile() && !isIgnoredFile(entry.name)) {
        try {
          const stat = await fs.promises.stat(abs);
          results.push({ absolutePath: abs, size: stat.size });
        } catch {
          // Unreadable file — skip
        }
      }
    }
  }
  await walk(folderAbsPath, 0);
  return results;
}

// ---------- IGDB matching ----------

/** Score how well an IGDB name matches the folder's cleaned title. 0..1, >= 0.85 auto-matches. */
function scoreMatch(folderClean: string, igdbName: string): number {
  const a = normalizeTitle(folderClean);
  const b = normalizeTitle(igdbName);
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  const aArr = a.split(" ").filter(Boolean);
  const bArr = b.split(" ").filter(Boolean);
  const aWords = new Set(aArr);
  const bWords = new Set(bArr);
  let inter = 0;
  aWords.forEach((w) => {
    if (bWords.has(w)) inter += 1;
  });
  const unionSet = new Set<string>([...aArr, ...bArr]);
  if (unionSet.size === 0) return 0;
  const jaccard = inter / unionSet.size;

  const prefixBonus = a.startsWith(b) || b.startsWith(a) ? 0.1 : 0;
  return Math.min(1, jaccard + prefixBonus);
}

async function bestIgdbMatch(folderName: string): Promise<{
  best: IGDBGame | null;
  candidates: IGDBGame[];
  cleaned: string;
  score: number;
}> {
  const igdbId = folderName.match(/\{\s*igdb[- ](\d+)\s*\}/i)?.[1];
  const steamAppId = folderName.match(/\[\s*steam[- ](\d+)\s*\]/i)?.[1];
  const switchTitleId = folderName.match(/\b(0100[0-9a-f]{12})\b/i)?.[1];
  const year = Number(folderName.match(/[([]((?:19|20)\d{2})[)\]]/)?.[1]) || undefined;
  const titleWithoutHints = folderName
    .replace(/\{\s*igdb[- ]\d+\s*\}/gi, " ")
    .replace(/\[\s*steam[- ]\d+\s*\]/gi, " ")
    .replace(/\b0100[0-9a-f]{12}\b/gi, " ")
    .replace(/\[v\d+\]/gi, " ");
  const cleaned = cleanReleaseName(titleWithoutHints) || titleWithoutHints.trim() || folderName;
  let candidates: IGDBGame[] = [];
  let verifiedHint = false;
  try {
    let identifiedId = igdbId ? Number(igdbId) : null;
    if (!identifiedId && steamAppId) {
      identifiedId = await igdbClient.getGameIdBySteamAppId(Number(steamAppId));
    }
    if (identifiedId) {
      const identifiedGame = await igdbClient.getGameById(identifiedId);
      if (identifiedGame) {
        candidates = [identifiedGame];
        verifiedHint = true;
      }
    }
    if (candidates.length === 0) {
      candidates = switchTitleId
        ? await igdbClient.searchGames(cleaned, 10, { platformId: 130 })
        : await igdbClient.searchGames(cleaned, 10);
      if (
        switchTitleId &&
        candidates.every((candidate) => scoreMatch(cleaned, candidate.name) < 0.85)
      ) {
        candidates = await igdbClient.searchGames(cleaned, 10);
      }
    }
  } catch (err) {
    igdbLogger.warn({ err, query: cleaned }, "IGDB search failed during library scan");
    return { best: null, candidates: [], cleaned, score: 0 };
  }
  if (candidates.length === 0) {
    igdbLogger.info(
      { folderName, candidates: 0, threshold: AUTO_MATCH_THRESHOLD },
      "IGDB returned no candidates for library folder"
    );
    return { best: null, candidates: [], cleaned, score: 0 };
  }

  let best = candidates[0]!;
  let bestScore = scoreMatch(cleaned, best.name);
  let bestRank = searchCandidateRank(best, cleaned, year);
  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i]!;
    const s = scoreMatch(cleaned, candidate.name);
    const rank = searchCandidateRank(candidate, cleaned, year);
    if (rank > bestRank) {
      best = candidate;
      bestScore = s;
      bestRank = rank;
    }
  }
  return { best, candidates, cleaned, score: verifiedHint ? 1 : bestScore };
}

function searchCandidateRank(candidate: IGDBGame, query: string, year?: number): number {
  const titleScore = scoreMatch(query, candidate.name);
  if (!year || !candidate.first_release_date || titleScore < 0.99) return titleScore;
  const candidateYear = new Date(candidate.first_release_date * 1000).getUTCFullYear();
  return (
    titleScore +
    (candidateYear === year ? 0.25 : -Math.min(Math.abs(candidateYear - year), 100) / 1000)
  );
}

// ---------- Ingestion ----------

function igdbToInsertGame(igdb: IGDBGame, userId: string): InsertGame {
  const releaseDate = igdb.first_release_date
    ? new Date(igdb.first_release_date * 1000).toISOString().slice(0, 10)
    : null;
  return {
    userId,
    igdbId: igdb.id,
    title: igdb.name,
    summary: igdb.summary ?? null,
    coverUrl: igdb.cover?.url ? `https:${igdb.cover.url.replace("t_thumb", "t_cover_big")}` : null,
    releaseDate,
    rating: igdb.rating ?? null,
    platforms: igdb.platforms?.map((p) => p.name) ?? [],
    genres: igdb.genres?.map((g) => g.name) ?? [],
    publishers:
      igdb.involved_companies?.filter((c) => c.publisher).map((c) => c.company.name) ?? [],
    developers:
      igdb.involved_companies?.filter((c) => c.developer).map((c) => c.company.name) ?? [],
    screenshots:
      igdb.screenshots?.map((s) => `https:${s.url.replace("t_thumb", "t_screenshot_big")}`) ?? [],
    status: "owned",
    releaseStatus: "released",
    source: "scan",
  } as InsertGame;
}

function normalizeCategory(category: string): GameFileCategory {
  // game_files only persists main | dlc | update | extra — "packs" folds into "extra".
  return category === "packs" ? "extra" : (category as GameFileCategory);
}

/**
 * Record scanned files against a game, skipping ones already tracked
 * (matched by absolute path) so re-scans don't create duplicates.
 */
async function assignFilesToGame(
  gameId: string,
  files: Array<{ absolutePath: string; size: number }>
): Promise<number> {
  const existing = await storage.getGameFiles(gameId);
  const existingPaths = new Set(existing.map((f) => f.filePath));

  let added = 0;
  for (const f of files) {
    if (existingPaths.has(f.absolutePath)) continue;
    const name = path.basename(f.absolutePath);
    const parentDir = path.basename(path.dirname(f.absolutePath)).toLowerCase();
    const category = ["dlc", "update", "extra", "packs"].includes(parentDir)
      ? normalizeCategory(parentDir)
      : normalizeCategory(categorizeDownload(path.parse(name).name).category);
    const insert: InsertGameFile = {
      gameId,
      downloadId: null,
      originalName: name,
      storedName: name,
      category,
      filePath: f.absolutePath,
      fileSize: f.size,
    };
    await storage.addGameFile(insert);
    added += 1;
  }
  return added;
}

/** Replace the tracked files owned by one previous install path with files in its repaired path. */
export async function replaceGameFilesFromPath(
  gameId: string,
  absolutePath: string,
  previousPath: string
): Promise<number> {
  const previous = path.resolve(previousPath);
  const existing = await storage.getGameFiles(gameId);
  const owned = existing.filter((file) => {
    const relative = path.relative(previous, path.resolve(file.filePath));
    return (
      relative === "" ||
      (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
    );
  });
  const overrides = new Map(
    owned
      .filter((file) => file.categoryOverridden)
      .map((file) => [path.relative(previous, file.filePath), file.category])
  );
  const stat = await fs.promises.lstat(absolutePath);
  const files: Array<{ absolutePath: string; size: number }> = [];
  const walk = async (current: string): Promise<void> => {
    const info = await fs.promises.lstat(current);
    if (info.isSymbolicLink())
      throw new Error("Cannot track a repaired install containing symbolic links");
    if (info.isFile()) {
      files.push({ absolutePath: current, size: info.size });
      return;
    }
    if (!info.isDirectory()) return;
    for (const entry of await fs.promises.readdir(current)) await walk(path.join(current, entry));
  };
  if (stat.isFile()) files.push({ absolutePath, size: stat.size });
  else if (stat.isDirectory()) await walk(absolutePath);
  const added = await assignFilesToGame(gameId, files);
  const replacementByRelative = new Map(
    files.map((file) => [
      path.relative(path.resolve(absolutePath), file.absolutePath),
      file.absolutePath,
    ])
  );
  for (const file of owned) await storage.removeGameFile(file.id);
  for (const [relative, category] of overrides) {
    const replacement = replacementByRelative.get(relative);
    const tracked =
      replacement &&
      (await storage.getGameFiles(gameId)).find((file) => file.filePath === replacement);
    if (tracked) await storage.updateGameFileCategory(tracked.id, category);
  }
  return added;
}

/** Rebase recorded file paths after moving a game folder, keeping row ids and metadata. */
export async function rebaseGameFiles(
  gameId: string,
  absolutePath: string,
  previousPath: string,
  canonical?: { from: string; to: string }
): Promise<number> {
  const moves = [{ from: path.resolve(previousPath), to: path.resolve(absolutePath) }];
  if (canonical) moves.push({ from: path.resolve(canonical.from), to: path.resolve(canonical.to) });
  let updated = 0;
  for (const file of await storage.getGameFiles(gameId)) {
    const filePath = path.resolve(file.filePath);
    const move = moves.find(
      (candidate) => filePath === candidate.from || isStrictlyInside(candidate.from, filePath)
    );
    if (!move) continue;
    await storage.updateGameFilePath(
      file.id,
      path.join(move.to, path.relative(move.from, filePath))
    );
    updated++;
  }
  return updated;
}

// ---------- Public API ----------

/** Force-assign an unmatched folder to a specific IGDB game (user override). */
/**
 * Search IGDB with a name the user typed for a folder awaiting review, when
 * none of the scan's candidates is right. The results replace the entry's
 * candidates shown in the list; every id offered so far stays accepted, so a
 * second tab still showing an earlier list can match from it.
 */
export async function searchUnmatchedFolder(
  rootFolderId: string,
  folderName: string,
  query: string,
  userId?: string
): Promise<UnmatchedEntry["candidates"]> {
  await hydrateScanState();
  if (userId && scanOwnersByFolder.get(rootFolderId) !== userId) {
    throw new Error("No matching unmatched entry for this root folder");
  }
  const entry = getUnmatchedEntry(rootFolderId, folderName);
  if (!entry) throw new ServiceMessageError("service.unmatched_entry_missing", {});
  const results = (await igdbClient.searchGames(query, 10)).sort((a, b) => {
    const year = Number(query.match(/[([]((?:19|20)\d{2})[)\]]/)?.[1]) || undefined;
    return (
      searchCandidateRank(b, query.replace(/[([](?:19|20)\d{2}[)\]]/g, " "), year) -
      searchCandidateRank(a, query.replace(/[([](?:19|20)\d{2}[)\]]/g, " "), year)
    );
  });
  // A rescan may have rebuilt the review list while IGDB answered; candidates
  // stored on the old entry would never be offered for matching.
  if (getUnmatchedEntry(rootFolderId, folderName) !== entry) {
    throw new ServiceMessageError("service.unmatched_entry_missing", {});
  }
  const accepted = offeredIds(entry);
  entry.candidates = toUnmatchedCandidates(results);
  for (const c of entry.candidates) accepted.add(c.igdbId);
  await persistScanState();
  return entry.candidates;
}

export async function matchUnmatchedFolder(
  rootFolderId: string,
  folderName: string,
  igdbId: number,
  userId: string
): Promise<{ gameId: string; filesAdded: number }> {
  await hydrateScanState();
  const rootFolder = await storage.getRootFolder(rootFolderId);
  if (!rootFolder) throw new ServiceMessageError("service.root_folder_missing", {});
  if (scanOwnersByFolder.get(rootFolderId) !== userId) {
    throw new ServiceMessageError("service.unmatched_entry_missing", {});
  }

  // Never join client-supplied `folderName` onto a filesystem path — resolve
  // it against the server-trusted list of folders/files this root folder's
  // own scan already discovered and queued for review.
  const entry = getUnmatchedEntry(rootFolderId, folderName);
  if (!entry) throw new ServiceMessageError("service.unmatched_entry_missing", {});
  const absolutePath = entry.absolutePath;
  let realRoot: string;
  let realEntry: string;
  try {
    [realRoot, realEntry] = await Promise.all([
      fs.promises.realpath(rootFolder.path),
      fs.promises.realpath(absolutePath),
    ]);
  } catch {
    throw new Error("Unmatched folder no longer exists");
  }
  const relativeEntry = path.relative(realRoot, realEntry);
  if (
    relativeEntry === "" ||
    relativeEntry === ".." ||
    relativeEntry.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativeEntry)
  ) {
    throw new Error("Unmatched folder is no longer within its configured root");
  }

  const stat = await fs.promises.stat(realEntry);
  if (!stat.isFile() && !stat.isDirectory()) {
    throw new ServiceMessageError("service.discovery_path_type_invalid", {});
  }
  const isFile = stat.isFile();
  const standaloneSize = isFile ? stat.size : 0;

  // Only accept one of the candidates the scan itself offered for this folder,
  // then fetch it by id. Re-searching IGDB here with the raw folder name (the
  // scan searches with the cleaned release name) returned a different list for
  // names like "Absolum v1.01 [CUSA53342] [EUR]", so every pick was rejected.
  if (!offeredIds(entry).has(igdbId)) {
    throw new ServiceMessageError("service.discovery_candidate_missing", {});
  }
  const igdb = await igdbClient.getGameById(igdbId);
  if (!igdb) throw new ServiceMessageError("service.discovery_candidate_missing", {});

  let game = await storage.getGameByIgdbId(igdbId);
  if (!game) {
    game = await storage.addGame(igdbToInsertGame(igdb, userId));
    await storage.updateGame(game.id, { libraryPath: absolutePath });
  } else {
    if (game.status !== "owned" && !isUserCuratedGameStatus(game.status)) {
      await storage.updateGameStatus(game.id, { status: "owned" }, { preserveCurated: true });
    }
    if (!game.libraryPath) {
      await storage.updateGame(game.id, { libraryPath: absolutePath });
    }
  }

  const files = isFile ? [{ absolutePath, size: standaloneSize }] : await listFiles(absolutePath);
  const filesAdded = await assignFilesToGame(game.id, files);

  clearUnmatched(rootFolderId, folderName);
  await persistScanState();
  return { gameId: game.id, filesAdded };
}

/**
 * Scan a single root folder. Runs to completion; progress/unmatched state is
 * available via `getScanProgress` / `getAllUnmatched` while it runs.
 */
export async function scanRootFolderById(rootFolderId: string, userId: string): Promise<void> {
  // Guard before the first await so two near-simultaneous requests for the
  // same root folder can't both pass this check and race on shared
  // progress/unmatched state or duplicate filesystem/IGDB work.
  if (activeScans.has(rootFolderId)) {
    igdbLogger.info({ rootFolderId }, "Skipping scan: already in progress for this root folder");
    return;
  }
  activeScans.add(rootFolderId);

  try {
    await hydrateScanState();
    const rootFolder = await storage.getRootFolder(rootFolderId);
    if (!rootFolder) throw new ServiceMessageError("service.root_folder_missing", {});
    if (!rootFolder.enabled) {
      igdbLogger.info({ rootFolderId }, "Skipping scan: root folder is disabled");
      return;
    }

    const activeProgress = progressByFolder.get(rootFolderId);
    const previous =
      activeProgress?.status === "queued" ? progressBeforeQueued.get(rootFolderId) : activeProgress;
    const canResume =
      previous?.status === "failed" &&
      previous.errorMessage === INTERRUPTED_SCAN_MESSAGE &&
      previous.rootFolderPath === rootFolder.path;
    const progress: ScanProgress =
      canResume && previous
        ? resumeScanProgress(previous, "running")
        : {
            rootFolderId,
            rootFolderPath: rootFolder.path,
            startedAt: new Date().toISOString(),
            status: "running",
            totalCandidates: 0,
            processedCandidates: 0,
            matched: 0,
            unmatched: 0,
            errors: 0,
          };
    scanOwnersByFolder.set(rootFolderId, userId);
    progressByFolder.set(rootFolderId, progress);
    progressBeforeQueued.delete(rootFolderId);
    progressOwnerBeforeQueued.delete(rootFolderId);
    if (!canResume) {
      processedCandidatesByFolder.set(rootFolderId, new Set());
      unmatchedByFolder.set(rootFolderId, []);
    }
    emitProgress(progress, userId);
    await persistScanState();

    await runScan(rootFolder, progress, userId);
  } finally {
    activeScans.delete(rootFolderId);
    // A missing or disabled folder never replaces its "queued" entry.
    await clearQueued(rootFolderId);
    const rescanUserId = rescanRequested.get(rootFolderId);
    if (rescanUserId !== undefined) {
      rescanRequested.delete(rootFolderId);
      const finished = progressByFolder.get(rootFolderId);
      if (finished) await markQueued(rootFolderId, finished.rootFolderPath, rescanUserId);
      // Never let the follow-up scan's failure replace this scan's own error.
      try {
        await scanRootFolderById(rootFolderId, rescanUserId);
      } catch (err) {
        routesLogger.error({ err, rootFolderId }, "deferred root folder rescan failed");
      }
    }
  }
}

/**
 * Scan a root folder after its settings changed (added, enabled, path edited).
 * Unlike a plain `scanRootFolderById`, a scan already running for this folder
 * does not swallow the request: one more scan runs once it finishes, so a new
 * path is never left unscanned.
 */
export async function rescanRootFolderById(rootFolderId: string, userId: string): Promise<void> {
  if (activeScans.has(rootFolderId)) {
    rescanRequested.set(rootFolderId, userId);
    return;
  }
  await scanRootFolderById(rootFolderId, userId);
}

type RootFolderRow = NonNullable<Awaited<ReturnType<typeof storage.getRootFolder>>>;

/** Auto-link a strongly matched candidate to a game and record its files. */
async function recordMatchedCandidate(
  cand: FolderCandidate,
  best: IGDBGame,
  userId: string,
  files: Array<{ absolutePath: string; size: number }>,
  progress: ScanProgress
): Promise<string> {
  // Flag before the first write: any of the writes below can succeed before a
  // later one throws, and clients must still refresh. An extra refresh when
  // nothing ended up written is harmless.
  gamesChangedByScan.add(progress);
  let game = await storage.getGameByIgdbId(best.id);
  if (!game) {
    game = await storage.addGame(igdbToInsertGame(best, userId));
    await storage.updateGame(game.id, { libraryPath: cand.absolutePath });
  } else {
    if (game.status !== "owned" && !isUserCuratedGameStatus(game.status)) {
      await storage.updateGameStatus(game.id, { status: "owned" }, { preserveCurated: true });
    }
    // An existing game (e.g. added manually or via wishlist) may not have a
    // discovered folder yet — set it without clobbering one already managed.
    if (!game.libraryPath) {
      await storage.updateGame(game.id, { libraryPath: cand.absolutePath });
    }
  }
  await assignFilesToGame(game.id, files);
  return game.id;
}

// Every IGDB id offered for an entry (scan candidates plus each name search),
// kept off the entry itself so the review list API does not expose it.
const offeredIdsByEntry = new WeakMap<UnmatchedEntry, Set<number>>();

function offeredIds(entry: UnmatchedEntry): Set<number> {
  let ids = offeredIdsByEntry.get(entry);
  if (!ids) {
    ids = new Set(entry.candidates.map((c) => c.igdbId));
    offeredIdsByEntry.set(entry, ids);
  }
  return ids;
}

function toUnmatchedCandidates(igdbCandidates: IGDBGame[]): UnmatchedEntry["candidates"] {
  return igdbCandidates.slice(0, 5).map((c) => ({
    igdbId: c.id,
    name: c.name,
    releaseYear: c.first_release_date
      ? new Date(c.first_release_date * 1000).getUTCFullYear()
      : null,
    coverUrl: safeIgdbCoverUrl(c.cover?.url),
  }));
}

function safeIgdbCoverUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl.startsWith("//") ? `https:${rawUrl}` : rawUrl);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "images.igdb.com" ||
      !url.pathname.startsWith("/igdb/image/upload/")
    ) {
      return null;
    }
    url.pathname = url.pathname.replace(/\/t_[^/]+\//, "/t_cover_small/");
    return url.href;
  } catch {
    return null;
  }
}

/** Queue a weakly matched (or unmatched) candidate for manual review. */
function recordUnmatchedCandidate(
  rootFolder: RootFolderRow,
  cand: FolderCandidate,
  igdbCandidates: IGDBGame[]
): void {
  const rootFolderId = rootFolder.id;
  const list = unmatchedByFolder.get(rootFolderId) ?? [];
  const candidateById = new Map(igdbCandidates.map((candidate) => [candidate.id, candidate]));
  const query = cleanReleaseName(cand.folderName) || cand.folderName;
  const year = Number(cand.folderName.match(/[([]((?:19|20)\d{2})[)\]]/)?.[1]) || undefined;
  list.push({
    rootFolderId,
    rootFolderPath: rootFolder.path,
    folderName: cand.folderName,
    absolutePath: cand.absolutePath,
    candidates: toUnmatchedCandidates(igdbCandidates).sort((a, b) => {
      const aCandidate = candidateById.get(a.igdbId);
      const bCandidate = candidateById.get(b.igdbId);
      return (
        (bCandidate ? searchCandidateRank(bCandidate, query, year) : 0) -
        (aCandidate ? searchCandidateRank(aCandidate, query, year) : 0)
      );
    }),
  });
  unmatchedByFolder.set(rootFolderId, list);
}

const AUTO_MATCH_THRESHOLD = 0.85;

// Scans that wrote at least one game row, whether or not the candidate then
// finished matching.
const gamesChangedByScan = new WeakSet<ScanProgress>();

/** Classify and (auto-)resolve a single scan candidate, updating `progress` in place. */
async function processCandidate(
  rootFolder: RootFolderRow,
  cand: FolderCandidate,
  userId: string,
  progress: ScanProgress
): Promise<string | undefined> {
  const files = cand.isFile
    ? [{ absolutePath: cand.absolutePath, size: cand.fileSize ?? 0 }]
    : await listFiles(cand.absolutePath);
  if (files.length === 0) return undefined;

  const { best, candidates: igdbCandidates, score } = await bestIgdbMatch(cand.folderName);

  if (best && score >= AUTO_MATCH_THRESHOLD) {
    const gameId = await recordMatchedCandidate(cand, best, userId, files, progress);
    progress.matched += 1;
    return gameId;
  } else {
    recordUnmatchedCandidate(rootFolder, cand, igdbCandidates);
    progress.unmatched += 1;
    return undefined;
  }
}

async function runScan(
  rootFolder: RootFolderRow,
  progress: ScanProgress,
  userId: string
): Promise<void> {
  const rootFolderId = rootFolder.id;
  try {
    const [listedCandidates, ignoredFolders, knownGames] = await Promise.all([
      listCandidates(rootFolder.path),
      storage.getIgnoredScanFolders(rootFolderId),
      storage.getAllGames(),
    ]);
    const ignoredNames = new Set(ignoredFolders.map((entry) => entry.folderName));
    const knownByPath = new Map(
      knownGames
        .filter((game) => game.libraryPath)
        .map((game) => [path.resolve(game.libraryPath!), game])
    );
    const candidates = listedCandidates.filter(
      (candidate) => !ignoredNames.has(candidate.folderName)
    );
    const candidateFiles = new Map<string, Array<{ absolutePath: string; size: number }>>();
    for (const candidate of candidates) {
      candidateFiles.set(
        candidate.folderName,
        candidate.isFile
          ? [{ absolutePath: candidate.absolutePath, size: candidate.fileSize ?? 0 }]
          : await listFiles(candidate.absolutePath)
      );
    }
    const titleIdsByCandidate = new Map(
      candidates.map((candidate) => [
        candidate.folderName,
        (candidateFiles.get(candidate.folderName) ?? [])
          .flatMap((file) => [
            ...path.basename(file.absolutePath).matchAll(/\b(0100[0-9a-f]{12})\b/gi),
          ])
          .map((match) => match[1]!.toUpperCase()),
      ])
    );
    candidates.sort((a, b) => {
      const hasBase = (candidate: FolderCandidate) =>
        (titleIdsByCandidate.get(candidate.folderName) ?? []).some((id) => id.endsWith("4000"));
      return Number(hasBase(b)) - Number(hasBase(a));
    });
    const familyGameIds = new Map<string, string>();
    const processedNames = processedCandidatesByFolder.get(rootFolderId) ?? new Set<string>();
    const candidateNames = new Set(candidates.map((candidate) => candidate.folderName));
    for (const processedName of processedNames) {
      if (!candidateNames.has(processedName)) processedNames.delete(processedName);
    }
    processedCandidatesByFolder.set(rootFolderId, processedNames);
    progress.totalCandidates = candidates.length;
    progress.processedCandidates = processedNames.size;
    emitProgress(progress, userId);
    await persistScanState();

    for (const cand of candidates) {
      if (processedNames.has(cand.folderName)) continue;
      progress.currentCandidate = cand.folderName;
      emitProgress(progress, userId);
      try {
        const knownGame = knownByPath.get(path.resolve(cand.absolutePath));
        const files = candidateFiles.get(cand.folderName) ?? [];
        const family = (titleIdsByCandidate.get(cand.folderName) ?? [])
          .map((id) => id.slice(0, 12))
          .find((id) => familyGameIds.has(id));
        if (knownGame) {
          if (files.length > 0) {
            gamesChangedByScan.add(progress);
            await assignFilesToGame(knownGame.id, files);
          }
          progress.matched += 1;
        } else if (family && files.length > 0) {
          gamesChangedByScan.add(progress);
          await assignFilesToGame(familyGameIds.get(family)!, files);
          progress.matched += 1;
        } else {
          const matchedGameId = await processCandidate(rootFolder, cand, userId, progress);
          if (matchedGameId) {
            for (const id of titleIdsByCandidate.get(cand.folderName) ?? []) {
              if (id.endsWith("4000")) familyGameIds.set(id.slice(0, 12), matchedGameId);
            }
          }
        }
      } catch (err) {
        progress.errors += 1;
        routesLogger.error({ err, folder: cand.folderName }, "scan: error processing folder");
      }
      processedNames.add(cand.folderName);
      progress.processedCandidates = processedNames.size;
      progress.currentCandidate = undefined;
      emitProgress(progress, userId);
      await persistScanState();
    }

    // Record the scan time first: the next folder of a batch is already
    // "queued", so nothing waits on I/O between this completion and its start.
    await storage.touchRootFolderScanned(rootFolderId);
    progress.status = "completed";
    progress.finishedAt = new Date().toISOString();
    progress.currentCandidate = undefined;
    emitProgress(progress, userId);
  } catch (err) {
    progress.status = "failed";
    progress.finishedAt = new Date().toISOString();
    const message = err instanceof Error ? err.message : String(err);
    progress.errorMessage = message;
    progress.errorMessageI18n = persistedServiceMessage(
      message,
      serviceErrorMetadata(err)
    ).errorMessageI18n;
    emitProgress(progress, userId);
    routesLogger.error({ err, rootFolderId }, "library scan failed");
  }
  // Auto-matched games were added or updated, even if the scan failed later.
  // Tell every open client to refresh its games list, since only the Discover
  // tab watches scan progress.
  await persistScanState();
  if (gamesChangedByScan.has(progress)) notifyUser("gameUpdated", rootFolderId, userId);
}

/**
 * Scan every enabled root folder after a settings change (post-processing
 * switched on). Uses `rescanRootFolderById`, so a folder already being scanned
 * gets one more pass instead of being skipped.
 */
export async function rescanAllEnabledRootFolders(userId: string): Promise<void> {
  await hydrateScanState();
  const folders = await storage.getEnabledRootFolders();
  for (const folder of folders) {
    if (!activeScans.has(folder.id)) await markQueued(folder.id, folder.path, userId);
  }
  for (const folder of folders) {
    // One folder failing (e.g. deleted mid-batch) must not stop the rest.
    try {
      await rescanRootFolderById(folder.id, userId);
    } catch (err) {
      routesLogger.error({ err, rootFolderId: folder.id }, "root folder scan failed");
    }
  }
}

export async function scanAllEnabledRootFolders(userId: string): Promise<void> {
  await hydrateScanState();
  const folders = await storage.getEnabledRootFolders();
  for (const folder of folders) {
    if (!activeScans.has(folder.id)) await markQueued(folder.id, folder.path, userId);
  }
  for (const folder of folders) {
    // One folder failing (e.g. deleted mid-batch) must not stop the rest.
    try {
      await scanRootFolderById(folder.id, userId);
    } catch (err) {
      routesLogger.error({ err, rootFolderId: folder.id }, "root folder scan failed");
    }
  }
}

// Expose internals for testing.
export const __testing = { scoreMatch, isIgnoredFile };
