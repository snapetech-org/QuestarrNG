import { test, expect } from "vitest";
import { initial, session, changes, cheapest, fits, invitation } from "./game-night";
test("couch needs seats, controllers, time and one tested copy", () => {
  const p = { ...initial, couch: 2, pads: 2, installed: true, prepare: 6 };
  expect(fits(p, "couch", 2, 51)).toBe(true);
  expect(fits(p, "couch", 2, 50)).toBe(false);
  expect(fits({ ...p, couch: 0, online: 4 }, "couch", 2, 60)).toBe(false);
  expect(fits({ ...p, pads: 1 }, "couch", 2, 60)).toBe(false);
  expect(
    JSON.stringify(
      invitation(
        { igdbId: 1, steamAppId: null, title: "A", installedVersion: null },
        { ...p, save: "private" },
        "couch",
      ),
    ),
  ).not.toContain("private");
});
test("unknown prices do not win, mod order matters", () => {
  expect(cheapest([1, 2], [1], [{ name: "a", price: NaN, includes: [2] }])).toBeUndefined();
  expect(
    cheapest(
      [1, 2],
      [],
      [
        { name: "a", price: 500, includes: [1] },
        { name: "b", price: 600, includes: [2] },
        { name: "bundle", price: 700, includes: [1, 2] },
      ],
    )?.price,
  ).toBe(700);
  expect(
    changes(session({ ...initial, mods: "a,b" }, "1"), session({ ...initial, mods: "b,a" }, "1")),
  ).toEqual(["mods"]);
});
import { campaignCard, compareCampaign, verifiedSetup } from "./game-night";
test("upgrade invalidates tests and campaign comparisons never share saves", () => {
  const p = { ...initial, installed: true, testedBuild: "v1", save: "private" };
  expect(verifiedSetup(p, "v2")).toBe(false);
  const g = { igdbId: 1, steamAppId: 2 };
  const raw = campaignCard(g, session(p, "v1"), "Round two");
  expect(raw).not.toContain("private");
  expect(compareCampaign(raw, g, session(p, "v2")).rows[0].state).toBe("different");
  expect(() => compareCampaign(raw, { ...g, igdbId: 4 }, session(p, "v1"))).toThrow();
});
