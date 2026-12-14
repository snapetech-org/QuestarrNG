// Correcting the platform of an already imported game: the stored target platform changes and,
// when the user asks for it, the game's folder moves to the folder of the new platform.
//
// Safety rules:
// - The source is the game's stored `libraryPath`, never a client-supplied path. The client only
//   sends the new platform and whether to move.
// - Only games stored as `<library root>/<platform folder>/...` are moved, and only to
//   `<library root>/<new platform folder>/...`: the rest of the path is kept as is.
// - An existing destination is never overwritten (see game-folder-move.ts).

import fs from "fs-extra";
import path from "node:path";
import type { Game } from "../shared/schema.js";
import { storage } from "./storage.js";
import { routesLogger as logger } from "./logger.js";
import { isStrictlyInside } from "./root-folders.js";
import { moveGameFolder, resolveRealLocation } from "./game-folder-move.js";
import { importManager } from "./services/index.js";
import { requestRommScanAfterImport } from "./romm.js";

export class PlatformRelocationError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409 = 409
  ) {
    super(message);
  }
}

export interface PlatformRelocationProposal {
  from: string;
  to: string;
  libraryRoot: string;
  currentFolder: string;
  newFolder: string;
  destinationExists: boolean;
}

/** Id of the platform the game should be filed under; null means "use the game's own platforms". */
export type NewTargetPlatform = number | null;

export async function previewPlatformRelocation(
  game: Pick<Game, "libraryPath" | "platforms">,
  userId: string,
  newTargetPlatformId: NewTargetPlatform
): Promise<PlatformRelocationProposal | null> {
  if (!game.libraryPath) return null;
  const config = await storage.getImportConfig(userId);
  const currentLocation = await importManager.resolveLibraryPlatformLocation(
    game,
    config.importPlatformIds,
    userId
  );
  const targetLocation = await importManager.resolveLibraryPlatformLocation(
    { ...game, targetPlatformId: newTargetPlatformId },
    config.importPlatformIds,
    userId
  );
  const [libraryRoot, targetLibraryRoot] = await Promise.all([
    resolveRealLocation(currentLocation.libraryRoot),
    resolveRealLocation(targetLocation.libraryRoot),
  ]);
  if (libraryRoot !== targetLibraryRoot) return null;
  const source = path.resolve(game.libraryPath);
  const [sourceCanonical, currentPath] = await Promise.all([
    resolveRealLocation(source),
    resolveRealLocation(path.resolve(libraryRoot, currentLocation.platformFolder)),
  ]);
  if (
    !isStrictlyInside(libraryRoot, sourceCanonical) ||
    !isStrictlyInside(currentPath, sourceCanonical)
  ) {
    return null;
  }
  const rest = path.relative(currentPath, sourceCanonical);
  if (!rest || rest === ".." || rest.startsWith(`..${path.sep}`) || path.isAbsolute(rest))
    return null;
  const newFolder = targetLocation.platformFolder;
  if (!newFolder || newFolder === currentLocation.platformFolder) return null;
  const destination = path.resolve(libraryRoot, newFolder, rest);
  if (!isStrictlyInside(libraryRoot, destination)) return null;
  return {
    from: source,
    to: destination,
    libraryRoot,
    currentFolder: currentLocation.platformFolder,
    newFolder,
    destinationExists: await fs.pathExists(destination),
  };
}

export interface TargetPlatformChange {
  targetPlatformId: number | null;
  targetPlatformName: string | null;
}

/**
 * Saves a game's target platform and, when asked, moves its folder to the folder of that
 * platform. Both happen under the game's lock, so two requests never interleave. The move comes
 * first: a refused move leaves files and target untouched (PlatformRelocationError), and a
 * failed target write puts the files back where they were.
 */
export async function changeGameTargetPlatform(
  gameId: string,
  userId: string,
  target: TargetPlatformChange,
  relocateFiles: boolean
): Promise<{ game: Game; relocatedTo: string | null }> {
  const release = await importManager.acquireGameLock(gameId);
  try {
    // Read after the lock: an import that just finished may have changed the game's path.
    const game = await storage.getGame(gameId);
    if (game?.userId !== userId) throw new PlatformRelocationError("Game not found", 404);

    let moved: { from: string; to: string; libraryRoot: string } | null = null;
    if (relocateFiles) {
      const proposal = await previewPlatformRelocation(game, userId, target.targetPlatformId);
      if (proposal) {
        const error = await moveGameFolder(
          game.id,
          proposal.libraryRoot,
          proposal.from,
          proposal.to
        );
        if (error) throw new PlatformRelocationError(error);
        moved = { from: proposal.from, to: proposal.to, libraryRoot: proposal.libraryRoot };
      }
    }

    let updated: Game | undefined;
    try {
      updated = await storage.updateGame(gameId, target);
    } catch (error) {
      if (moved) {
        const rollbackError = await moveGameFolder(gameId, moved.libraryRoot, moved.to, moved.from);
        if (rollbackError) {
          logger.error({ gameId, rollbackError }, "Could not roll back a platform relocation");
        }
      }
      throw error;
    }
    if (!updated) {
      if (moved) {
        const rollbackError = await moveGameFolder(gameId, moved.libraryRoot, moved.to, moved.from);
        if (rollbackError) {
          logger.error({ gameId, rollbackError }, "Could not roll back a platform relocation");
        }
      }
      throw new PlatformRelocationError("Game not found", 404);
    }
    // RomM keeps the game under its old platform until it scans the new folder.
    if (moved) requestRommScanAfterImport();
    return { game: updated, relocatedTo: moved?.to ?? null };
  } finally {
    release();
  }
}
