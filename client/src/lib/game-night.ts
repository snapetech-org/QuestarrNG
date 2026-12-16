import { z } from "zod";

export type Session = {
  build: string;
  dlc: string;
  mods: string;
  runtime: string;
  save: string;
};
export type Mode = "couch" | "online";
const count = z.int().nonnegative();
const sessionSchema = z.object({
  build: z.string(),
  dlc: z.string(),
  mods: z.string(),
  runtime: z.string(),
  save: z.string(),
});
const setupSchema = sessionSchema.omit({ build: true }).extend({
  couch: count,
  online: count,
  pads: count,
  installed: z.boolean(),
  testedBuild: z.string().optional(),
  minutes: count,
  prepare: count,
  notes: z.string().max(4000),
  baseline: sessionSchema.optional(),
  wait: z.object({ reason: z.string(), value: z.string() }).optional(),
  tests: z
    .array(
      z.object({
        device: z.string(),
        route: z.string(),
        build: z.string(),
        fps: z.number(),
        watts: z.number(),
        jitter: z.number(),
        at: count,
      })
    )
    .max(20),
});
export type Setup = z.infer<typeof setupSchema>;

export function readSetups(value: unknown): Record<string, Setup> {
  const items: Record<string, Setup> = Object.create(null);
  if (!value || typeof value !== "object" || Array.isArray(value)) return items;
  for (const [id, entry] of Object.entries(value)) {
    const result = setupSchema.safeParse(entry);
    if (result.success) items[id] = result.data;
  }
  return items;
}

export const initial: Setup = {
  couch: 0,
  online: 0,
  pads: 0,
  installed: false,
  minutes: 45,
  prepare: 0,
  notes: "",
  runtime: "",
  mods: "",
  save: "",
  dlc: "",
  tests: [],
};
export function session(p: Setup, build: string): Session {
  return { build, dlc: p.dlc, mods: p.mods, runtime: p.runtime, save: p.save };
}
export function changes(before: Session, now: Session) {
  return (Object.keys(now) as (keyof Session)[]).filter((k) => before[k] !== now[k]);
}
export function verifiedSetup(p: Setup, build: string | null) {
  return p.installed && p.testedBuild === (build ?? "");
}
export function campaignCard(
  g: { igdbId: number | null; steamAppId: number | null },
  s: Session,
  recap: string
) {
  return JSON.stringify({
    schema: "ng-campaign-v1",
    igdb: g.igdbId,
    steam: g.steamAppId,
    build: s.build,
    mods: s.mods,
    dlc: s.dlc,
    runtime: s.runtime,
    recap,
  });
}
export function compareCampaign(
  raw: string,
  g: { igdbId: number | null; steamAppId: number | null },
  s: Session
) {
  if (raw.length > 12000) throw Error();
  const c = JSON.parse(raw);
  if (
    c?.schema !== "ng-campaign-v1" ||
    !((g.igdbId && c.igdb === g.igdbId) || (g.steamAppId && c.steam === g.steamAppId)) ||
    (g.igdbId && c.igdb && c.igdb !== g.igdbId) ||
    (g.steamAppId && c.steam && c.steam !== g.steamAppId) ||
    [c.build, c.dlc, c.runtime, c.mods, c.recap].some(
      (v) => typeof v !== "string" || v.length > 2000
    )
  )
    throw Error();
  return {
    recap: c.recap as string,
    rows: (["build", "dlc", "mods", "runtime"] as const).map((key) => ({
      key,
      host: c[key] as string,
      state: !c[key] || !s[key] ? "unknown" : c[key] === s[key] ? "same" : "different",
    })),
  };
}
export function fits(p: Setup, mode: Mode, people: number, minutes: number) {
  return (
    p.installed &&
    people >= 2 &&
    p[mode] >= people &&
    (mode === "online" || p.pads >= people) &&
    p.minutes > 0 &&
    p.prepare >= 0 &&
    p.minutes + p.prepare <= minutes
  );
}
export function invitation(
  g: {
    title: string;
    igdbId: number | null;
    steamAppId: number | null;
    installedVersion: string | null;
  },
  p: Setup,
  mode: Mode
) {
  return {
    schema: "ng-evening-v1",
    kind: "pc",
    title: g.title,
    igdb: g.igdbId,
    steam: g.steamAppId,
    mode,
    seats: mode === "couch" ? Math.min(p.pads, p.couch) : p.online,
    minutes: p.minutes,
    setup: p.prepare,
    installed: verifiedSetup(p, g.installedVersion),
    build: g.installedVersion,
  };
}
export type Offer = { name: string; price: number; includes: number[] };
// Integer prices in a single chosen currency. Limit the power set to 14 missing items.
export function cheapest(want: number[], owned: number[], offers: Offer[]) {
  const have = new Set(owned);
  const missing = [...new Set(want.filter((id) => !have.has(id)))];
  if (missing.length > 14) throw Error("Compare up to 14 missing expansions at once.");
  const plan = new Map<number, { price: number; names: string[] }>([[0, { price: 0, names: [] }]]);
  for (const offer of offers) {
    if (!Number.isSafeInteger(offer.price) || offer.price < 0) continue;
    const mask = missing.reduce(
      (bits, id, i) => (offer.includes.includes(id) ? bits | (1 << i) : bits),
      0
    );
    if (!mask) continue;
    for (const [bits, cost] of [...plan]) {
      const price = cost.price + offer.price;
      if (Number.isSafeInteger(price) && price < (plan.get(bits | mask)?.price ?? Infinity))
        plan.set(bits | mask, { price, names: [...cost.names, offer.name] });
    }
  }
  return plan.get((1 << missing.length) - 1);
}
