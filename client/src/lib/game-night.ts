export type Session = {
  build: string;
  dlc: string;
  mods: string;
  runtime: string;
  save: string;
};
export type Mode = "couch" | "online";
export type Setup = {
  couch: number;
  online: number;
  pads: number;
  installed: boolean;
  minutes: number;
  prepare: number;
  notes: string;
  runtime: string;
  mods: string;
  save: string;
  dlc: string;
  baseline?: Session;
  wait?: { reason: string; value: string };
  tests: {
    device: string;
    route: string;
    build: string;
    fps: number;
    watts: number;
    jitter: number;
    at: number;
  }[];
};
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
    installed: p.installed,
    build: g.installedVersion,
  };
}
export type Offer = { name: string; price: number; includes: number[] };
// Integer prices in a single chosen currency. Limit the power set to 14 missing items.
export function cheapest(want: number[], owned: number[], offers: Offer[]) {
  const missing = [...new Set(want.filter((id) => !owned.includes(id)))];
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
