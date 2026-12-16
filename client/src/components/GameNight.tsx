import { formatInterfaceMessage, useInterfaceLanguage } from "@/lib/interface-locale";
import PickSwap from "./PickSwap";
import { useState } from "react";
import { useCurrentUser } from "@/lib/auth";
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
const watchLabels: Record<string, string> = {
  "Deck verified": "interface.deck_verified_47e9b42c",
  "Linux rating improved": "interface.linux_rating_improved_b6f58aea",
  "Co-op listed": "interface.co_op_listed_91d50c52",
  "New installed build": "interface.new_installed_build_3d002c47",
};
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
  const user = useCurrentUser();
  return user ? <Planner key={user.id} storage={"gameNight/v1/" + user.id} {...props} /> : null;
}
function Planner({ games, storage, start }: Props & { storage: string }) {
  const { t } = useInterfaceLanguage();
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
      setMessage(t("interface.storage_unavailable_changes_only_a759de23"));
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
        {formatInterfaceMessage("interface.game_night_count_setups_fit_aler_e02c3a56", {
          count: options.length,
          alerts: alerts.length,
        })}
      </summary>
      <div className="space-y-3 py-2">
        <p>{t("interface.use_your_library_filters_below_c_849bca3b")}</p>
        <PickSwap games={games} choose={select} />
        <div className="flex flex-wrap items-end gap-3">
          <label>
            {t("interface.play_29ab6f83")}
            <select
              className="block bg-background"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              <option value="couch">{t("interface.on_one_tv_161e3a6a")}</option>
              <option value="online">{t("interface.online_bc3b88aa")}</option>
            </select>
          </label>
          <label>
            {t("interface.people_8390060e")}
            <Input
              type="number"
              min={2}
              value={people}
              onChange={(e) => setPeople(Math.max(2, Math.ceil(+e.target.value)))}
            />
          </label>
          <label>
            {t("interface.available_minutes_dc13a919")}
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
              {t("interface.revisit_c09533bb")} {x.title}
            </Button>{" "}
            {t(watchLabels[items[x.id]?.wait?.reason ?? ""] ?? "")}
          </p>
        ))}
        <label>
          {t("interface.game_c2762327")}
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
          {g.gameModes?.join(" · ") || t("interface.modes_unknown_b97ecc85")} ·{" "}
          {build || t("interface.build_unknown_11df34f5")}
        </p>
        <label>
          <input
            type="checkbox"
            checked={verifiedSetup(p, build)}
            onChange={(e) => patch({ installed: e.target.checked, testedBuild: build })}
          />{" "}
          {t("interface.installed_and_tested_here_073d1e55")}
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {input("couch", t("interface.couch_seats_b9cc42cf"))}
          {input("pads", t("interface.controllers_d9dad496"))}
          {input("online", t("interface.online_seats_f6d72c80"))}
          {input("minutes", t("interface.play_time_min_195e4257"))}
          {input("prepare", t("interface.setup_min_b1f5ad99"))}
        </div>
        <Button
          disabled={!verifiedSetup(p, build) || !fits(p, mode, people, minutes)}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(JSON.stringify(invitation(g, p, mode)));
              setMessage(t("interface.copied_title_ids_build_and_setup_38dd07ff"));
            } catch {
              setMessage(t("interface.clipboard_unavailable_on_this_co_4571b776"));
            }
          }}
        >
          {t("interface.copy_for_seerrng_d8fa09ff")}
        </Button>
        <p role="status">{message}</p>
        <details>
          <summary>{t("interface.resume_my_campaign_dae903fa")}</summary>
          <label>
            {t("interface.where_i_left_off_controls_and_ne_9aec0c80")}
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
                  runtime: t("interface.runtime_and_version_f0864212"),
                  dlc: t("interface.expansions_9e2528f3"),
                  mods: t("interface.mods_in_load_order_including_ver_1bbe6c99"),
                  save: t("interface.save_slot_or_backup_reference_80f83ec8"),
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
              {t("interface.changes_since_last_good_session_882f38fc")}{" "}
              {changes(p.baseline, now).join(", ") || t("interface.none_recorded_67968141")}
            </p>
          )}
          <Button onClick={() => patch({ baseline: now })}>
            {t("interface.remember_working_setup_96312228")}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              void start(g.id).catch(() =>
                setMessage(t("interface.could_not_update_playing_status_95d180aa"))
              )
            }
          >
            {t("interface.mark_playing_edda997e")}
          </Button>
          <Campaign key={g.id} game={g} current={now} />
          <p>{t("interface.this_records_settings_only_back_b3358f2d")}</p>
        </details>
        <details>
          <summary>{t("interface.revisit_when_something_changes_ded89d24")}</summary>
          <select
            className="bg-background"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {["Deck verified", "Linux rating improved", "Co-op listed", "New installed build"].map(
              (x) => (
                <option key={x} value={x}>
                  {t(watchLabels[x] ?? x)}
                </option>
              )
            )}
          </select>
          <Button onClick={() => patch({ wait: { reason, value: check(g, reason) } })}>
            {t("interface.watch_for_change_8058911d")}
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
                  setMessage(t("interface.storage_unavailable_e64878bc"));
                }
              }}
            >
              {t("interface.stop_watching_6ebef1bb")}{" "}
              {t(watchLabels[p.wait.reason] ?? p.wait.reason)}
            </Button>
          )}
        </details>
        <GameCosts key={g.id} game={g} />
        <details>
          <summary>{t("interface.local_or_streaming_6b9d4d99")}</summary>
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
              {t("interface.device_bdcbb413")}
              <Input name="device" maxLength={80} required />
            </label>
            <select
              aria-label={t("interface.route_d7d630be")}
              className="bg-background"
              name="route"
            >
              <option value="local">{t("interface.local_28b223a8")}</option>
              <option value="stream">{t("interface.stream_a582e785")}</option>
            </select>
            {["fps", "watts", "jitter"].map((k) => (
              <label key={k}>
                {k} {k === "jitter" ? "(ms)" : ""}
                <Input name={k} type="number" step="any" min={k === "fps" ? 1 : 0} required />
              </label>
            ))}
            <Button type="submit">{t("interface.record_test_67d36b40")}</Button>
          </form>
          <p>{t("interface.manual_results_for_this_build_or_00185d0a")}</p>
          {p.tests
            .filter((t) => build && t.build === build)
            .sort((a, b) => b.fps - a.fps || a.jitter - b.jitter || a.watts - b.watts)
            .map((result) => (
              <p key={result.at}>
                {result.device} · {result.route} · {result.fps} {t("interface.fps_e93f4f7d")}{" "}
                {result.jitter} {t("interface.ms_9fa6e53c")} {result.watts}{" "}
                {t("interface.w_360ba6af")} {new Date(result.at).toLocaleDateString()}
              </p>
            ))}
          <p>
            {p.tests.filter((t) => !build || t.build !== build).length}{" "}
            {t("interface.stale_or_unverified_results_excl_7baf5388")}
          </p>
        </details>
      </div>
    </details>
  );
}
function GameCosts({ game }: { game: Game }) {
  const { t } = useInterfaceLanguage();
  const [answer, setAnswer] = useState("");
  const extras = game.expansions ?? [];
  if (!extras.length) return null;
  return (
    <details>
      <summary>{t("interface.compare_expansion_costs_dd838603")}</summary>
      <p>{t("interface.enter_prices_from_the_same_store_740a059a")}</p>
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
              {
                name: t("interface.bundle_e6397a25"),
                price: price("bundle"),
                includes: ids("included"),
              },
            ]);
            setAnswer(
              best
                ? best.names.length
                  ? best.names.join(" + ") + " · " + (best.price / 100).toFixed(2)
                  : t("interface.nothing_missing_from_the_selecti_60f18987")
                : t("interface.missing_prices_or_bundle_details_d83ca518")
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
              aria-label={formatInterfaceMessage("interface.name_price_e5295a89", { name: x.name })}
            />
          </fieldset>
        ))}
        <label>
          {t("interface.bundle_price_ce469a18")}
          <Input type="number" min="0" step="0.01" name="bundle" />
        </label>
        <Button type="submit">{t("interface.find_lowest_total_94253746")}</Button>
        <p role="status">{answer}</p>
      </form>
    </details>
  );
}

function Campaign({ game, current }: { game: Game; current: ReturnType<typeof session> }) {
  const { t } = useInterfaceLanguage();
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
      <summary>{t("interface.compare_with_a_friend_082823ad")}</summary>
      <p>{t("interface.share_versions_expansions_and_mo_25f9655c")}</p>
      <label>
        {t("interface.optional_recap_to_share_9279207c")}
        <textarea maxLength={2000} value={recap} onChange={(e) => set(e.target.value)} />
      </label>
      <label>
        {t("interface.send_this_setup_b57aadac")}
        <textarea
          readOnly
          onFocus={(e) => e.target.select()}
          value={campaignCard(game, current, recap)}
        />
      </label>
      <label>
        {t("interface.paste_their_setup_bea0b979")}
        <textarea maxLength={12000} value={raw} onChange={(e) => paste(e.target.value)} />
      </label>
      {report === null && (
        <p role="alert">{t("interface.check_the_game_and_pasted_setup_29813521")}</p>
      )}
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
