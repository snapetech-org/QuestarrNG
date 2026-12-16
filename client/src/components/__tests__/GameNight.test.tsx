import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Game } from "@shared/schema";
import GameNight from "@/components/GameNight";
import { initial } from "@/lib/game-night";
import { useCurrentUser } from "@/lib/auth";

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
