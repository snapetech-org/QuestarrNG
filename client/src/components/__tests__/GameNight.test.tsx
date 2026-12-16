import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Game } from "@shared/schema";
import GameNight from "@/components/GameNight";
import { initial } from "@/lib/game-night";
import { useCurrentUser } from "@/lib/auth";
import { nonce, seal, shelf } from "@/lib/pick-swap";

vi.mock("@/lib/auth", () => ({ useCurrentUser: vi.fn() }));

it("shows only the current account's notes and device tests and clears them on logout", () => {
  const key = "gameNight/v1/alice";
  const game = { id: "g", title: "Example", status: "owned", installedVersion: "v1" } as Game;
  const view = <GameNight games={[game]} start={vi.fn()} />;
  localStorage.setItem(
    key,
    JSON.stringify({
      g: {
        ...initial,
        notes: "private objective",
        tests: [
          {
            build: "v1",
            fps: 60,
            watts: 12,
            jitter: 0,
            device: "My handheld",
            route: "local",
            at: 1,
          },
        ],
      },
    })
  );
  try {
    vi.mocked(useCurrentUser).mockReturnValue({ id: "alice", username: "Alice" });
    const { rerender, container } = render(view);
    expect(screen.getByDisplayValue("private objective")).toBeInTheDocument();
    expect(screen.getByText(/My handheld/)).toBeInTheDocument();
    vi.mocked(useCurrentUser).mockReturnValue({ id: "bob", username: "Bob" });
    rerender(<GameNight {...view.props} />);
    expect(screen.queryByDisplayValue("private objective")).toBeNull();
    expect(screen.queryByText(/My handheld/)).toBeNull();
    vi.mocked(useCurrentUser).mockReturnValue(null);
    rerender(<GameNight {...view.props} />);
    expect(container).toBeEmptyDOMElement();
  } finally {
    localStorage.removeItem(key);
  }
});

const game = {
  id: "game",
  title: "Example",
  status: "owned",
  igdbId: 7,
  installedVersion: "v1",
  expansions: [{ id: 10, name: "Island" }],
} as Game;
const key = "gameNight/v1/planner";
const change = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (label: string | RegExp) => fireEvent.click(screen.getByText(label));

beforeEach(() => {
  vi.mocked(useCurrentUser).mockReturnValue({ id: "planner", username: "Planner" });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(key);
});

it("copies a tested setup without notes or save paths and detects changed campaign settings", async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
  vi.stubGlobal("navigator", Object.create(navigator, { clipboard: { value: { writeText } } }));
  const start = vi.fn().mockRejectedValue(new Error());
  render(<GameNight games={[game]} start={start} />);
  expect(screen.getByText("Copy for SeerrNG")).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Installed and tested here"));
  change("Couch seats", "3");
  change("Controllers", "3");
  change("People", "3");
  change("Available minutes", "60");
  change(/Where I left off/, "private notes");
  change(/Save slot/, "private path");
  click("Remember working setup");
  expect(screen.getByText(/None recorded/)).toBeInTheDocument();
  change(/Runtime and version/, "Proton");
  expect(screen.getByText(/Changes since last good session/)).toHaveTextContent("runtime");
  click("Copy for SeerrNG");
  expect(await screen.findByText(/Copied title/)).toBeInTheDocument();
  expect(writeText.mock.calls[0]?.[0]).not.toContain("private");
  expect(JSON.parse(writeText.mock.calls[0]?.[0])).toMatchObject({ seats: 3, build: "v1" });
  click("Copy for SeerrNG");
  expect(await screen.findByText(/Clipboard unavailable/)).toBeInTheDocument();
  change(/Optional recap/, "At the gate");
  const card = screen.getByLabelText("Send this setup") as HTMLTextAreaElement;
  fireEvent.focus(card);
  expect(card.value).not.toContain("private");
  change("Paste their setup", "{}");
  expect(screen.getByText(/Check the game/)).toBeInTheDocument();
  change("Paste their setup", card.value);
  expect(screen.getByText(/runtime · same/)).toBeInTheDocument();
  click("Mark playing");
  expect(await screen.findByText(/Could not update/)).toBeInTheDocument();
  expect(start).toHaveBeenCalledWith(game.id);
});

it("compares missing expansions, bundle discounts and owned items", () => {
  render(<GameNight games={[game]} start={vi.fn()} />);
  const compare = () => click("Find lowest total");
  compare();
  expect(screen.getByText(/Nothing missing/)).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("want"));
  compare();
  expect(screen.getByText(/Missing prices/)).toBeInTheDocument();
  change("Island price", "9.99");
  compare();
  expect(screen.getByText(/Island · 9.99/)).toBeInTheDocument();
  change("Bundle price", "5");
  fireEvent.click(screen.getByLabelText("included"));
  compare();
  expect(screen.getByText(/Bundle · 5.00/)).toBeInTheDocument();
});

it.each([
  ["Deck verified", { deckStatus: "verified" }],
  ["Linux rating improved", { protonTier: "gold" }],
  ["Co-op listed", { gameModes: ["Co-operative"] }],
  ["New installed build", { installedVersion: "v2" }],
] as const)("watches and clears a %s change", (reason, update) => {
  const { rerender } = render(<GameNight games={[game]} start={vi.fn()} />);
  fireEvent.change(screen.getByText("Deck verified").closest("select")!, {
    target: { value: reason },
  });
  click("Watch for change");
  expect(screen.queryByText("Revisit Example")).toBeNull();
  rerender(<GameNight games={[{ ...game, ...update } as Game]} start={vi.fn()} />);
  click("Revisit Example");
  click(/Stop watching/);
  expect(screen.queryByText("Revisit Example")).toBeNull();
});

it("handles corrupt records and refuses to count tests after a build update", () => {
  localStorage.setItem(key, "{");
  const { rerender } = render(<GameNight games={[game]} start={vi.fn()} />);
  change("Device", "Deck");
  change("fps", "60");
  change("watts", "8");
  change(/jitter/, "1");
  click("Record test");
  expect(screen.getByText(/Deck · local/)).toBeInTheDocument();
  rerender(<GameNight games={[{ ...game, installedVersion: null }]} start={vi.fn()} />);
  expect(screen.queryByText(/Deck · local/)).toBeNull();
  expect(screen.getByText(/1 stale/)).toBeInTheDocument();
});

it("rejects reflected codes and altered reveals before opening the committed pick", async () => {
  render(<GameNight games={[game]} start={vi.fn()} />);
  fireEvent.click(screen.getByLabelText("Example"));
  click("Prepare my shortlist");
  const outgoing = screen.getByLabelText(/Send your shortlist/) as HTMLTextAreaElement;
  fireEvent.focus(outgoing);
  const mine = shelf(outgoing.value);
  const friend = { session: nonce(), games: ["First", "Second"] };
  change("Paste their shortlist", outgoing.value);
  click("Open their shortlist");
  expect(await screen.findByText(/Check the code/)).toBeInTheDocument();
  change("Paste their shortlist", JSON.stringify(friend));
  click("Open their shortlist");
  change(/Pick their next game/, "1");
  click("Lock my pick");
  const locked = (await screen.findByLabelText(/Send your sealed pick/)) as HTMLTextAreaElement;
  change("Paste their sealed pick", locked.value);
  click("Accept sealed pick");
  expect(await screen.findByText(/Check the code/)).toBeInTheDocument();
  const pick = { from: friend.session, to: mine.session, index: 0, salt: nonce() };
  change("Paste their sealed pick", await seal(pick, mine));
  click("Accept sealed pick");
  change("Paste their reveal code", JSON.stringify({ ...pick, salt: nonce() }));
  click("Reveal both games");
  expect(await screen.findByText(/Check the code/)).toBeInTheDocument();
  change("Paste their reveal code", JSON.stringify(pick));
  click("Reveal both games");
  expect(await screen.findByText(/You play Example. They play Second/)).toBeInTheDocument();
  click("Open my pick");
  click("Start over");
  expect(screen.getByText("Prepare my shortlist")).toBeDisabled();
});
