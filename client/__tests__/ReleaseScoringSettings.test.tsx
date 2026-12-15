/** @vitest-environment jsdom */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTestQueryClient } from "./test-utils";
import ReleaseScoringSettings from "@/components/ReleaseScoringSettings";
import ReleaseScoreBadge, {
  titleMatchLabel,
  XrelStatusBadge,
} from "@/components/ReleaseScoreBadge";
import { DEFAULT_RELEASE_PROFILE } from "@shared/release-scoring";
import type { UserSettings } from "@shared/schema";

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const apiRequest = vi.fn();
vi.mock("@/lib/queryClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/queryClient")>()),
  apiRequest: (...args: unknown[]) => apiRequest(...args),
}));

const savedFormats = [
  {
    id: "f1",
    name: "Trusted groups",
    specs: [{ field: "group" as const, mode: "exact" as const, value: "CODEX" }],
    score: 50,
    hardReject: false,
    enabled: true,
  },
];

function renderSettings(maxSizeBytes: number | null = null) {
  const client = createTestQueryClient();
  const settings = {
    releaseScoringEnabled: true,
    releaseScoringProfile: JSON.stringify({
      profile: { ...DEFAULT_RELEASE_PROFILE, maxSizeBytes },
      formats: savedFormats,
    }),
  } as UserSettings;
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ReleaseScoringSettings settings={settings} />
      </QueryClientProvider>
    ),
  };
}

describe("ReleaseScoringSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiRequest.mockResolvedValue({ json: async () => ({}) });
  });

  it("lists built-in rules and saved inline custom formats", async () => {
    renderSettings();
    expect(await screen.findByDisplayValue("Trusted groups")).toBeInTheDocument();
    const repack = screen.getByText("Repack").closest("div.grid");
    expect(repack && within(repack).getByRole("spinbutton")).toHaveValue(8);
    expect(screen.getAllByText("Always enforced").length).toBeGreaterThan(0);
  });

  it("saves profile limits and built-in rule weights through settings", async () => {
    renderSettings();
    const repack = screen.getByText("Repack").closest("div.grid");
    fireEvent.change(repack && within(repack).getByRole("spinbutton"), {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByLabelText("Minimum score"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /Save release scoring/i }));

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("PATCH", "/api/settings", expect.any(Object))
    );
    const payload = apiRequest.mock.calls.at(-1)?.[2] as { releaseScoringProfile: string };
    const saved = JSON.parse(payload.releaseScoringProfile);
    expect(saved.profile).toMatchObject({
      minScore: 30,
      builtInOverrides: { repack: { points: 20 } },
    });
  });

  it("preserves a precise maximum size when saving another setting", async () => {
    renderSettings(1_250_000_000);
    expect(screen.getByLabelText("Maximum size (GiB)")).toHaveValue(1.2);
    fireEvent.change(screen.getByLabelText("Minimum score"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /Save release scoring/i }));

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("PATCH", "/api/settings", expect.any(Object))
    );
    const payload = apiRequest.mock.calls.at(-1)?.[2] as { releaseScoringProfile: string };
    expect(JSON.parse(payload.releaseScoringProfile).profile.maxSizeBytes).toBe(1_250_000_000);
  });

  it("adds and saves an inline custom format", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: /Add format/i }));
    const names = screen.getAllByLabelText("Name");
    fireEvent.change(names[names.length - 1]!, { target: { value: "No demos" } });
    const values = screen.getAllByLabelText("Value");
    fireEvent.change(values[values.length - 1]!, { target: { value: "FitGirl" } });
    fireEvent.click(screen.getByRole("button", { name: /Save release scoring/i }));

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("PATCH", "/api/settings", expect.any(Object))
    );
    const payload = apiRequest.mock.calls.at(-1)?.[2] as { releaseScoringProfile: string };
    expect(JSON.parse(payload.releaseScoringProfile).formats).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "No demos" })])
    );
  });

  it("blocks saving an inline custom format with an unusable regex", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: /Add format/i }));
    const modes = screen.getAllByLabelText("Match");
    fireEvent.change(modes[modes.length - 1]!, { target: { value: "regex" } });
    const values = screen.getAllByLabelText("Value");
    fireEvent.change(values[values.length - 1]!, { target: { value: "(?=x)" } });
    expect(screen.getByRole("button", { name: /Save release scoring/i })).toBeDisabled();
  });
});

describe("ReleaseScoreBadge", () => {
  it("opens the breakdown with lines and rejections", async () => {
    render(
      <ReleaseScoreBadge
        evaluation={{
          accepted: false,
          score: 20,
          lines: [{ ruleId: "repack", label: "Repack", points: 8 }],
          rejections: [{ code: "title_sequel", detail: "2" }],
          titleMatch: "sequel",
          indexerCategory: "unknown",
          category: "main",
          matchedFormats: [],
          preferredProtocol: true,
        }}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Score 20, rejected/ }));
    expect(await screen.findByText("The release is a sequel (2)")).toBeInTheDocument();
    expect(screen.getByText("+8")).toBeInTheDocument();
  });
});

describe("titleMatchLabel", () => {
  it("words a continued title by the release category", () => {
    expect(titleMatchLabel("spinoff", "main")).toBe("Spin-off title");
    expect(titleMatchLabel("spinoff", "dlc")).toBe(
      "Title continues past the game name (DLC or update?)"
    );
    expect(titleMatchLabel("spinoff", "update")).toBe(
      "Title continues past the game name (DLC or update?)"
    );
  });

  it("leaves the other title matches as they are", () => {
    expect(titleMatchLabel("exact", "dlc")).toBe("Exact title");
    expect(titleMatchLabel("mismatch", "main")).toBe("Different game");
    expect(titleMatchLabel("sequel", "update")).toBe("Sequel");
  });
});

describe("XrelStatusBadge", () => {
  const base = {
    accepted: true,
    score: 10,
    lines: [],
    rejections: [],
    titleMatch: "exact" as const,
    indexerCategory: "unknown" as const,
    category: "main" as const,
    matchedFormats: [],
    preferredProtocol: true,
  };

  it("labels verified, nuked and unlisted releases, and nothing without xREL data", () => {
    const { rerender, container } = render(<XrelStatusBadge evaluation={base} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<XrelStatusBadge evaluation={{ ...base, xrel: "verified" }} />);
    expect(screen.getByText("xREL")).toBeInTheDocument();
    rerender(<XrelStatusBadge evaluation={{ ...base, xrel: "not_found" }} />);
    expect(screen.getByText("Not on xREL")).toBeInTheDocument();
    rerender(
      <XrelStatusBadge evaluation={{ ...base, xrel: "nuked", xrelNukeReason: "bad crack" }} />
    );
    expect(screen.getByTitle("Nuked on xREL: bad crack")).toBeInTheDocument();
  });
});
