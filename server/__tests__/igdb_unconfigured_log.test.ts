import { beforeEach, describe, expect, it, vi } from "vitest";

const logger = vi.hoisted(() => ({ warn: vi.fn(), debug: vi.fn(), info: vi.fn(), error: vi.fn() }));

vi.mock("../logger.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../logger.js")>()),
  igdbLogger: logger,
}));
vi.mock("../config.js", () => ({
  config: {
    igdb: { clientId: undefined, clientSecret: undefined, isConfigured: false },
    server: { isTest: true },
    database: { dialect: "sqlite", url: ":memory:" },
  },
}));
vi.mock("../storage.js", () => ({
  storage: { getSystemConfig: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock("../ssrf.js", () => ({ safeFetch: vi.fn() }));

describe("IGDB search without credentials", () => {
  beforeEach(() => vi.clearAllMocks());

  it("warns once instead of on every search", async () => {
    const { igdbClient } = await import("../igdb.js");
    for (let i = 0; i < 5; i++) {
      expect(await igdbClient.searchGames("zelda")).toEqual([]);
    }
    const configurationWarnings = logger.warn.mock.calls.filter(([message]) =>
      String(message).includes("IGDB credentials not configured")
    );
    expect(configurationWarnings).toHaveLength(1);
  });
});
