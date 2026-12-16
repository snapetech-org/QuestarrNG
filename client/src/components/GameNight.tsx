import PickSwap from "./PickSwap";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cheapest,
  changes,
  verifiedSetup,
  campaignCard,
  compareCampaign,
  fits,
  initial,
  invitation,
  readSetups,
  session,
  type Mode,
  type Setup,
} from "@/lib/game-night";
import type { Game } from "@shared/schema";

type Props = { games: Game[]; start: (game: string) => Promise<void> };
function check(g: Game, reason: string) {
  switch (reason) {
    case "Deck verified":
      return g.deckStatus === "verified" ? "yes" : "";
    case "Linux rating improved":
      return String(
        ["borked", "bronze", "silver", "gold", "platinum"].indexOf(
          g.protonTier?.toLowerCase() ?? ""
        )
      );
    case "Co-op listed":
      return g.gameModes?.some((s) => /^co-?operative$/i.test(s)) ? "yes" : "";
    case "New installed build":
      return g.installedVersion ?? "";
    default:
      return "";
  }
}
function alertFor(game: Game, p: Setup) {
  if (!p.wait) return false;
  const current = check(game, p.wait.reason);
  return p.wait.reason === "Linux rating improved"
    ? Number(current) > Number(p.wait.value)
    : Boolean(current && current !== p.wait.value);
}

export default function GameNight(props: Props) {
  const { user } = useAuth();
  return user ? <Planner key={user.id} storage={"gameNight/v1/" + user.id} {...props} /> : null;
}
function Planner({ games, storage, start }: Props & { storage: string }) {
  const [items, setItems] = useState<Record<string, Setup>>(() => {
    try {
      return readSetups(JSON.parse(localStorage.getItem(storage) ?? "{}"));
    } catch {
      return readSetups(null);
    }
  });
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<Mode>("couch");
  const [people, setPeople] = useState(2),
    [minutes, setMinutes] = useState(90);
  const [chosen, select] = useState("");
  const [reason, setReason] = useState("Deck verified");
  const g = games.find((x) => x.id === chosen) ?? games[0];
  if (!g) return null;
  const setupFor = (id: string) => (Object.hasOwn(items, id) ? (items[id] ?? initial) : initial);
  const alerts = games.filter((game) => alertFor(game, setupFor(game.id)));
  const options = games.filter(
    (game) =>
      verifiedSetup(setupFor(game.id), game.installedVersion) &&
      fits(setupFor(game.id), mode, people, minutes)
  );
  const p = setupFor(g.id);
  const build = g.installedVersion ?? "";
  const now = session(p, build);
  const patch = (v: Partial<Setup>) => {
    const next = { ...items, [g.id]: { ...p, ...v } };
    setItems(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setMessage("");
    } catch {
      setMessage("Storage unavailable. Changes only last until this page closes.");
    }
  };
  const input = (k: "couch" | "online" | "pads" | "minutes" | "prepare", label: string) => (
    <label>
      {label}
      <Input
        type="number"
        min={0}
        value={p[k]}
        onChange={(e) => patch({ [k]: Math.max(0, Math.floor(+e.target.value)) })}
      />
    </label>
  );
  return (
    <details className="rounded-lg border p-3">
      <summary>
        Game night · {options.length} setups fit · {alerts.length} worth revisiting
      </summary>
      <div className="space-y-3 py-2">
        <p>
          Use your library filters below. Confirm each setup once in this browser. Online capacity
          still needs compatible guests.
        </p>
        <PickSwap games={games} choose={select} />
        <div className="flex flex-wrap items-end gap-3">
          <label>
            Play
            <select
              className="block bg-background"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              <option value="couch">On one TV</option>
              <option value="online">Online</option>
            </select>
          </label>
          <label>
            People
            <Input
              type="number"
              min={2}
              value={people}
              onChange={(e) => setPeople(Math.max(2, Math.ceil(+e.target.value)))}
            />
          </label>
          <label>
            Available minutes
            <Input
              type="number"
              min={1}
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            />
          </label>
        </div>
        {options.map((x) => (
          <Button variant="outline" key={x.id} onClick={() => select(x.id)}>
            {x.title}
          </Button>
        ))}
        {alerts.map((x) => (
          <p key={x.id}>
            <Button variant="outline" onClick={() => select(x.id)}>
              Revisit {x.title}
            </Button>{" "}
            {items[x.id]?.wait?.reason}
          </p>
        ))}
        <label>
          Game
          <select
            className="block max-w-full bg-background"
            value={g.id}
            onChange={(e) => select(e.target.value)}
          >
            {games.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
        <p>
          {g.gameModes?.join(" · ") || "Modes unknown"} · {build || "Build unknown"}
        </p>
        <label>
          <input
            type="checkbox"
            checked={verifiedSetup(p, build)}
            onChange={(e) => patch({ installed: e.target.checked, testedBuild: build })}
          />{" "}
          Installed and tested here
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {input("couch", "Couch seats")}
          {input("pads", "Controllers")}
          {input("online", "Online seats")}
          {input("minutes", "Play time (min)")}
          {input("prepare", "Setup (min)")}
        </div>
        <Button
          disabled={!verifiedSetup(p, build) || !fits(p, mode, people, minutes)}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(JSON.stringify(invitation(g, p, mode)));
              setMessage(
                "Copied title, IDs, build and setup for SeerrNG. Notes and saves stay here."
              );
            } catch {
              setMessage("Clipboard unavailable on this connection.");
            }
          }}
        >
          Copy for SeerrNG
        </Button>
        <p role="status">{message}</p>
        <details>
          <summary>Resume my campaign</summary>
          <label>
            Where I left off, controls and next objective
            <textarea
              className="block w-full bg-background"
              maxLength={4000}
              value={p.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
          {(["runtime", "dlc", "mods", "save"] as const).map((k) => (
            <label key={k}>
              {
                {
                  runtime: "Runtime and version",
                  dlc: "Expansions",
                  mods: "Mods in load order, including versions",
                  save: "Save slot or backup reference",
                }[k]
              }
              <Input
                maxLength={2000}
                value={p[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
          {p.baseline && (
            <p>
              Changes since last good session ·{" "}
              {changes(p.baseline, now).join(", ") || "None recorded"}
            </p>
          )}
          <Button onClick={() => patch({ baseline: now })}>Remember working setup</Button>
          <Button
            variant="outline"
            onClick={() =>
              void start(g.id).catch(() => setMessage("Could not update playing status."))
            }
          >
            Mark playing
          </Button>
          <Campaign key={g.id} game={g} current={now} />
          <p>This records settings only. Back up the save separately before updating.</p>
        </details>
        <details>
          <summary>Revisit when something changes</summary>
          <select
            className="bg-background"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {["Deck verified", "Linux rating improved", "Co-op listed", "New installed build"].map(
              (x) => (
                <option key={x}>{x}</option>
              )
            )}
          </select>
          <Button onClick={() => patch({ wait: { reason, value: check(g, reason) } })}>
            Watch for change
          </Button>
          {p.wait && (
            <Button
              variant="outline"
              onClick={() => {
                const copy = { ...p };
                delete copy.wait;
                const next = { ...items, [g.id]: copy };
                try {
                  localStorage.setItem(storage, JSON.stringify(next));
                  setItems(next);
                } catch {
                  setMessage("Storage unavailable");
                }
              }}
            >
              Stop watching · {p.wait.reason}
            </Button>
          )}
        </details>
        <GameCosts key={g.id} game={g} />
        <details>
          <summary>Local or streaming</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              patch({
                tests: [
                  {
                    device: String(d.get("device")),
                    route: String(d.get("route")),
                    build,
                    fps: Number(d.get("fps")),
                    watts: Number(d.get("watts")),
                    jitter: Number(d.get("jitter")),
                    at: Date.now(),
                  },
                  ...p.tests,
                ].slice(0, 20),
              });
            }}
          >
            <label>
              Device
              <Input name="device" maxLength={80} required />
            </label>
            <select aria-label="Route" className="bg-background" name="route">
              <option>Local</option>
              <option>Stream</option>
            </select>
            {["fps", "watts", "jitter"].map((k) => (
              <label key={k}>
                {k} {k === "jitter" ? "(ms)" : ""}
                <Input name={k} type="number" step="any" min={k === "fps" ? 1 : 0} required />
              </label>
            ))}
            <Button type="submit">Record test</Button>
          </form>
          <p>Manual results for this build, ordered by frame rate, then jitter and power.</p>
          {p.tests
            .filter((t) => build && t.build === build)
            .sort((a, b) => b.fps - a.fps || a.jitter - b.jitter || a.watts - b.watts)
            .map((t) => (
              <p key={t.at}>
                {t.device} · {t.route} · {t.fps} fps · {t.jitter} ms · {t.watts} W ·{" "}
                {new Date(t.at).toLocaleDateString()}
              </p>
            ))}
          <p>
            {p.tests.filter((t) => !build || t.build !== build).length} stale or unverified results
            excluded.
          </p>
        </details>
      </div>
    </details>
  );
}
function GameCosts({ game }: { game: Game }) {
  const [answer, setAnswer] = useState("");
  const extras = game.expansions ?? [];
  if (!extras.length) return null;
  return (
    <details>
      <summary>Compare expansion costs</summary>
      <p>Enter prices from the same store and region. Only tick confirmed bundle contents.</p>
      <form
        onChange={() => setAnswer("")}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const price = (k: string) => (d.get(k) ? Math.round(Number(d.get(k)) * 100) : NaN);
          const ids = (k: string) => d.getAll(k).map(Number);
          try {
            const best = cheapest(ids("want"), ids("owned"), [
              ...extras.map((x) => ({
                name: x.name,
                price: price(String(x.id)),
                includes: [x.id],
              })),
              { name: "Bundle", price: price("bundle"), includes: ids("included") },
            ]);
            setAnswer(
              best
                ? best.names.length
                  ? best.names.join(" + ") + " · " + (best.price / 100).toFixed(2)
                  : "Nothing missing from the selection."
                : "Missing prices or bundle details."
            );
          } catch (err) {
            setAnswer(String(err));
          }
        }}
      >
        {extras.map((x) => (
          <fieldset key={x.id}>
            <legend>{x.name}</legend>
            {["owned", "want", "included"].map((k) => (
              <label key={k}>
                <input type="checkbox" name={k} value={x.id} />
                {k}{" "}
              </label>
            ))}
            <Input
              type="number"
              min="0"
              step="0.01"
              name={String(x.id)}
              aria-label={x.name + " price"}
            />
          </fieldset>
        ))}
        <label>
          Bundle price
          <Input type="number" min="0" step="0.01" name="bundle" />
        </label>
        <Button type="submit">Find lowest total</Button>
        <p role="status">{answer}</p>
      </form>
    </details>
  );
}

function Campaign({ game, current }: { game: Game; current: ReturnType<typeof session> }) {
  const [raw, paste] = useState("");
  const [recap, set] = useState("");
  if (!game.igdbId && !game.steamAppId) return null;
  let report;
  try {
    if (raw) report = compareCampaign(raw, game, current);
  } catch {
    report = null;
  }
  return (
    <details>
      <summary>Compare with a friend</summary>
      <p>Share versions, expansions and mods. Your private note and save location are omitted.</p>
      <label>
        Optional recap to share
        <textarea maxLength={2000} value={recap} onChange={(e) => set(e.target.value)} />
      </label>
      <label>
        Send this setup
        <textarea
          readOnly
          onFocus={(e) => e.target.select()}
          value={campaignCard(game, current, recap)}
        />
      </label>
      <label>
        Paste their setup
        <textarea maxLength={12000} value={raw} onChange={(e) => paste(e.target.value)} />
      </label>
      {report === null && <p role="alert">Check the game and pasted setup.</p>}
      {report && (
        <>
          <p>{report.recap}</p>
          {report.rows.map((r) => (
            <p key={r.key}>
              {r.key} · {r.state} · {r.host}
            </p>
          ))}
        </>
      )}
    </details>
  );
}
