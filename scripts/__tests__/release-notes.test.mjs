import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  injectCuratedNotes,
  isRecoverableReleaseNoteValidationError,
  isReleaseNoteShipped,
  isShippedReleaseNoteChanged,
} from "../release-notes.mjs";

describe("isRecoverableReleaseNoteValidationError", () => {
  it("allows only the release-fragment metadata and body-length failures handled by recovery", () => {
    expect(
      isRecoverableReleaseNoteValidationError(
        "release-notes/example.md: body must be 30-400 characters and describe the user impact"
      )
    ).toBe(true);
    expect(
      isRecoverableReleaseNoteValidationError(
        "release-notes/example.md: area must be a 2-32 character lowercase slug such as `bookshelf` or `release-pipeline`"
      )
    ).toBe(true);
    expect(isRecoverableReleaseNoteValidationError("release-notes/example.md: action is required")).toBe(
      false
    );
  });
});

describe("injectCuratedNotes", () => {
  it("finds a version heading with a release date without building a regex from the version", () => {
    const changelog = "## [1.7.3] - 2026-10-02\n\n### Security\n\n- Summary.\n";
    const result = injectCuratedNotes(changelog, "### User-facing changes\n\n- Note.", "1.7.3");

    expect(result).toContain("## [1.7.3] - 2026-10-02");
    expect(result).toContain("### User-facing changes\n\n- Note.");
    expect(result.indexOf("### User-facing changes")).toBeLessThan(result.indexOf("### Security"));
  });

  it("keeps an already assembled release section unchanged on rerun", () => {
    const changelog = "## [1.8.0] - 2026-10-03\n\n## [1.7.3] - 2026-10-02\n";
    const notes = "### User-facing changes\n\n#### Changed\n\n- Note.";
    const firstPass = injectCuratedNotes(changelog, notes, "1.8.0");

    expect(injectCuratedNotes(firstPass, notes, "1.8.0")).toBe(firstPass);
  });

  it("creates a dated version section when release notes have no prepared heading", () => {
    const changelog =
      "# Changelog\n\nAll notable changes are documented here.\n\n" +
      "## [1.9.2] - 2026-10-06\n\n- Previous release.\n";
    const notes = "### User-facing changes\n\n#### Added\n\n- New behavior.";

    const result = injectCuratedNotes(changelog, notes, "1.9.3", "2026-10-12");

    expect(result).toBe(
      "# Changelog\n\nAll notable changes are documented here.\n\n" +
        "## [1.9.3] - 2026-10-12\n\n" +
        `${notes}\n\n` +
        "## [1.9.2] - 2026-10-06\n\n- Previous release.\n"
    );
    expect(injectCuratedNotes(result, notes, "1.9.3", "2026-10-12")).toBe(result);
  });

  it("rejects invalid release dates", () => {
    expect(() => injectCuratedNotes("# Changelog\n", "Notes.", "1.9.3", "2026-02-30")).toThrow(
      "Invalid changelog date: 2026-02-30."
    );
  });

  it("rejects a changelog version outside the numeric semver format", () => {
    expect(() => injectCuratedNotes("## [1.7.3]", "Notes.", "1.7.3-questarr")).toThrow(
      "Invalid changelog version: 1.7.3-questarr."
    );
  });

  it("uses the highest reachable version tag when checking shipped fragments", () => {
    const repo = mkdtempSync(path.join(os.tmpdir(), "questarr-release-note-tags-"));
    const note = "release-notes/example.md";
    const runGit = (...args) =>
      execFileSync("git", args, { cwd: repo, stdio: "ignore" });

    try {
      runGit("init", "--quiet", "--initial-branch=main");
      runGit("config", "user.name", "Release note test");
      runGit("config", "user.email", "release-note-test@example.invalid");
      mkdirSync(path.join(repo, "release-notes"));
      writeFileSync(path.join(repo, note), "Original release note.\n");
      runGit("add", note);
      runGit("commit", "--quiet", "-m", "add release note");
      runGit("tag", "-a", "v1.11.0", "-m", "QuestarrNG v1.11.0");

      writeFileSync(path.join(repo, note), "Changed release note.\n");
      runGit("commit", "--quiet", "-am", "change shipped release note");
      runGit("tag", "v1.5.0");

      expect(isReleaseNoteShipped(note, "HEAD", repo)).toBe(true);
      expect(isShippedReleaseNoteChanged(note, "HEAD", repo)).toBe(true);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});
