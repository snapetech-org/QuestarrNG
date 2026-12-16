import { formatInterfaceMessage, useInterfaceLanguage } from "@/lib/interface-locale";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Game } from "@shared/schema";
import { nonce, reveal, seal, shelf, type Shelf, type Pick } from "@/lib/pick-swap";
export default function PickSwap({
  games,
  choose,
}: {
  games: Game[];
  choose: (id: string) => void;
}) {
  const { t } = useInterfaceLanguage();
  const [round, reset] = useState(0);
  return (
    <details>
      <summary>{t("interface.swap_secret_picks_0fdb8a74")}</summary>
      <Swap key={round} games={games} choose={choose} />
      <Button variant="outline" onClick={() => reset(round + 1)}>
        {t("interface.start_over_24299867")}
      </Button>
    </details>
  );
}
function Swap({ games, choose }: { games: Game[]; choose: (id: string) => void }) {
  const { t } = useInterfaceLanguage();
  const options = games.filter(
    (g) => ["owned", "shelved"].includes(g.status) && g.title.trim() && g.title.length <= 200
  );
  const [list, mark] = useState<string[]>([]);
  const [mine, start] = useState<Shelf>();
  const [other, pair] = useState<Shelf>();
  const [locked, lock] = useState<{ pick: Pick; digest: string }>();
  const [digest, commit] = useState("");
  const [answer, show] = useState("");
  const [raw, edit] = useState("");
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const [index, pick] = useState(0);
  async function step() {
    if (!mine || busy) return;
    wait(true);
    try {
      if (!other) {
        const value = shelf(raw);
        if (value.session === mine.session) throw Error();
        pair(value);
      } else if (!locked) {
        const p = { from: mine.session, to: other.session, index, salt: nonce() };
        lock({ pick: p, digest: await seal(p, other) });
      } else if (!digest) {
        if (!/^[a-f0-9]{64}$/.test(raw.trim()) || raw.trim() === locked.digest) throw Error();
        commit(raw.trim());
      } else show(await reveal(raw, digest, mine, other));
      report("");
      edit("");
    } catch {
      report(
        !globalThis.crypto?.subtle
          ? t("interface.use_https_or_localhost_to_lock_p_048b5fdd")
          : t("interface.check_the_code_and_round_changed_21661c9d")
      );
    } finally {
      wait(false);
    }
  }
  const message = !mine
    ? ""
    : !other
      ? JSON.stringify(mine)
      : !locked
        ? ""
        : !digest
          ? locked.digest
          : JSON.stringify(locked.pick);
  const winner = options.find((g) => g.title === answer);
  return (
    <div className="space-y-2">
      <p>{t("interface.each_person_opens_this_panel_and_f50a1ff5")}</p>
      {!mine ? (
        <>
          <fieldset className="max-h-48 overflow-auto">
            <legend>{t("interface.choose_up_to_100_owned_or_shelve_6650868f")}</legend>
            {Array.from(new Set(options.map((g) => g.title))).map((t) => (
              <label className="block" key={t}>
                <input
                  type="checkbox"
                  checked={list.includes(t)}
                  disabled={list.length >= 100 && !list.includes(t)}
                  onChange={(e) =>
                    mark(e.target.checked ? [...list, t] : list.filter((x) => x !== t))
                  }
                />{" "}
                {t}
              </label>
            ))}
          </fieldset>
          <Button disabled={!list.length} onClick={() => start({ session: nonce(), games: list })}>
            {t("interface.prepare_my_shortlist_624caabc")}
          </Button>
        </>
      ) : answer && other && locked ? (
        <div role="status">
          <p>
            {formatInterfaceMessage("interface.you_play_mine_they_play_theirs_9402e0a8", {
              mine: answer,
              theirs: other.games[locked.pick.index] ?? "",
            })}
          </p>
          {winner && (
            <Button onClick={() => choose(winner.id)}>
              {t("interface.open_my_pick_1b771f36")}
            </Button>
          )}
        </div>
      ) : (
        <>
          {message && (
            <label>
              {!other
                ? t("interface.step_1_send_your_shortlist_9ffee6b2")
                : !digest
                  ? t("interface.step_2_send_your_sealed_pick_860978c8")
                  : t("interface.step_3_send_your_reveal_code_4772cbd4")}
              <textarea
                className="block w-full bg-background"
                readOnly
                value={message}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}
          {other && !locked ? (
            <label>
              {t("interface.pick_their_next_game_17603d75")}{" "}
              <select
                className="bg-background"
                onChange={(e) => pick(+e.target.value)}
                value={index}
              >
                {other.games.map((g, i) => (
                  <option value={i} key={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {!other
                ? t("interface.paste_their_shortlist_725c97f2")
                : !digest
                  ? t("interface.paste_their_sealed_pick_919b475d")
                  : t("interface.paste_their_reveal_code_068e0cba")}
              <textarea maxLength={30000} value={raw} onChange={(e) => edit(e.target.value)} />
            </label>
          )}
          <Button disabled={busy || ((!other || !!locked) && !raw)} onClick={() => void step()}>
            {!other
              ? t("interface.open_their_shortlist_3d2bce0f")
              : !locked
                ? t("interface.lock_my_pick_4a716261")
                : !digest
                  ? t("interface.accept_sealed_pick_3f152744")
                  : t("interface.reveal_both_games_82311bf4")}
          </Button>
        </>
      )}
      <p role="status">{error}</p>
    </div>
  );
}
