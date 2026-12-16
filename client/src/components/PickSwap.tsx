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
  const [round, reset] = useState(0);
  return (
    <details>
      <summary>Swap secret picks</summary>
      <Swap key={round} games={games} choose={choose} />
      <Button variant="outline" onClick={() => reset(round + 1)}>
        Start over
      </Button>
    </details>
  );
}
function Swap({ games, choose }: { games: Game[]; choose: (id: string) => void }) {
  const options = games.filter(
    (g) => ["owned", "shelved"].includes(g.status) && g.title.trim() && g.title.length <= 200,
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
          ? "Use HTTPS or localhost to lock picks."
          : "Check the code and round. Changed picks cannot be opened.",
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
      <p>
        Each person opens this panel and keeps it open for one round. Exchange the three codes in
        order. Only the titles you tick leave your library.
      </p>
      {!mine ? (
        <>
          <fieldset className="max-h-48 overflow-auto">
            <legend>Choose up to 100 owned or shelved titles</legend>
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
            Prepare my shortlist
          </Button>
        </>
      ) : answer && other && locked ? (
        <div role="status">
          <p>
            You play {answer}. They play {other.games[locked.pick.index]}.
          </p>
          {winner && <Button onClick={() => choose(winner.id)}>Open my pick</Button>}
        </div>
      ) : (
        <>
          {message && (
            <label>
              {!other
                ? "1 · Send your shortlist"
                : !digest
                  ? "2 · Send your sealed pick"
                  : "3 · Send your reveal code"}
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
              Pick their next game{" "}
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
              Paste their {!other ? "shortlist" : !digest ? "sealed pick" : "reveal code"}
              <textarea maxLength={30000} value={raw} onChange={(e) => edit(e.target.value)} />
            </label>
          )}
          <Button disabled={busy || ((!other || !!locked) && !raw)} onClick={() => void step()}>
            {!other
              ? "Open their shortlist"
              : !locked
                ? "Lock my pick"
                : !digest
                  ? "Accept sealed pick"
                  : "Reveal both games"}
          </Button>
        </>
      )}
      <p role="status">{error}</p>
    </div>
  );
}
