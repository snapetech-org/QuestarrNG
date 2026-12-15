import { beforeEach, describe, expect, it, vi } from "vitest";

const { fsMock, rommMock } = vi.hoisted(() => ({
  fsMock: {
    ensureDir: vi.fn().mockResolvedValue(undefined),
    pathExists: vi.fn().mockResolvedValue(false),
    stat: vi.fn().mockResolvedValue({ isDirectory: () => false }),
    readdir: vi.fn().mockResolvedValue([]),
  },
  rommMock: {
    isRommPlatformFoldersEnabled: vi.fn<() => Promise<boolean>>(),
    requestRommScanAfterImport: vi.fn(),
  },
}));

vi.mock("fs-extra", () => ({ default: fsMock }));
vi.mock("../downloaders.js", () => ({ DownloaderManager: { getDownloadDetails: vi.fn() } }));
vi.mock("../romm.js", () => rommMock);

import { ImportManager } from "../services/ImportManager.js";
import { isValidRommSlug, ROMM_SLUG_BY_IGDB_PLATFORM_ID } from "../../shared/romm-platforms.js";
import { makeImportConfig } from "./helpers/import-test-helpers.js";

function resolveFolder(
  platforms: unknown[],
  downloadTitle = "Some.Game-GRP",
  targetPlatformId: number | null = null,
  importPlatformIds: number[] = []
) {
  const storage = {
    getGameDownload: vi.fn().mockResolvedValue({
      id: "dl-1",
      gameId: "g1",
      downloaderId: "d1",
      downloadHash: "abc",
      downloadTitle,
    }),
    getGame: vi.fn().mockResolvedValue({
      id: "g1",
      title: "Some Game",
      userId: "u1",
      platforms,
      targetPlatformId,
    }),
    getImportConfig: vi
      .fn()
      .mockResolvedValue(makeImportConfig({ libraryRoot: "/roms", importPlatformIds })),
    getDownloader: vi.fn().mockResolvedValue(undefined),
  };
  const manager = new ImportManager(
    storage as never, // NOSONAR
    { translatePath: vi.fn(), getConfiguredRoots: vi.fn().mockResolvedValue([]) } as never, // NOSONAR
    {} as never, // NOSONAR
    {} as never // NOSONAR
  );
  return manager.resolveLibraryPlatformFolder({ platforms, targetPlatformId }, importPlatformIds);
}

describe("RomM platform folders", () => {
  beforeEach(() => {
    rommMock.isRommPlatformFoldersEnabled.mockResolvedValue(true);
  });

  it("uses the RomM slug of the game's platform", async () => {
    expect(await resolveFolder([{ id: 19, name: "Super Nintendo" }])).toBe("snes");
    expect(await resolveFolder([8])).toBe("ps2");
  });

  it("uses the game's platform when release-title inference is not part of this helper", async () => {
    expect(await resolveFolder([130])).toBe("switch");
  });

  it("uses the chosen target platform before defaulting to win", async () => {
    expect(await resolveFolder(["Super Nintendo"], "Some.Game-GRP", 19)).toBe("snes");
  });

  it("puts Switch 2 games in switch-2, not win (#1393)", async () => {
    expect(await resolveFolder([{ id: 508, name: "Nintendo Switch 2" }])).toBe("switch-2");
  });

  it("keeps the game's platform when it is outside the allowed platforms (#1393)", async () => {
    expect(await resolveFolder([508], "Some.Game-GRP", null, [6])).toBe("switch-2");
  });

  it("puts PC games in win", async () => {
    expect(await resolveFolder([])).toBe("PC");
    expect(await resolveFolder([6])).toBe("win");
  });

  it("keeps the readable folder for a platform RomM has no slug for", async () => {
    expect(await resolveFolder([9999])).toBe("PC");
  });

  it("keeps readable folder names when the option is off", async () => {
    rommMock.isRommPlatformFoldersEnabled.mockResolvedValue(false);
    expect(await resolveFolder([19])).toBe("SNES");
  });
});

describe("game platform ids", () => {
  it("reads ids, numeric strings, names and objects, and ignores the rest", () => {
    const manager = new ImportManager(
      {} as never, // NOSONAR
      {} as never, // NOSONAR
      {} as never, // NOSONAR
      {} as never // NOSONAR
    );
    expect(
      manager.getGamePlatformIds({
        platforms: [6, "130", "Nintendo Switch 2", { id: 19 }, { id: "20" }, "unknown", null],
      })
    ).toEqual([6, 130, 508, 19, 20]);
    expect(manager.getGamePlatformIds({ platforms: undefined })).toEqual([]);
  });
});

describe("RomM platform table", () => {
  it("uses RomM's universal slugs, which differ from IGDB's for a few platforms", () => {
    expect(ROMM_SLUG_BY_IGDB_PLATFORM_ID[7]).toBe("psx");
    expect(ROMM_SLUG_BY_IGDB_PLATFORM_ID[29]).toBe("genesis");
    expect(ROMM_SLUG_BY_IGDB_PLATFORM_ID[48]).toBe("ps4");
    expect(ROMM_SLUG_BY_IGDB_PLATFORM_ID[86]).toBe("tg16");
    expect(ROMM_SLUG_BY_IGDB_PLATFORM_ID[119]).toBe("neo-geo-pocket");
  });

  it("only holds slugs that are safe folder names", () => {
    for (const slug of Object.values(ROMM_SLUG_BY_IGDB_PLATFORM_ID)) {
      expect(isValidRommSlug(slug)).toBe(true);
    }
    for (const bad of ["../x", "a/b", "A", "", ".hidden", "a\\b", "x..y"]) {
      expect(isValidRommSlug(bad)).toBe(false);
    }
  });
});
