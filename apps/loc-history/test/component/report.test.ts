import { describe, expect, test } from "vitest";
import type { Snapshot } from "../../src/history.ts";
import { renderReport } from "../../src/report.ts";

// An agent passes the whole page to T3 Code's HTML render tool, so the page
// stays far under the tool's 512,000-character limit.
const DISPLAY_BUDGET = 60_000;
const SUBJECT_LIMIT = 72;
const LONG_HISTORY = 5000;
const DAY_MS = 86_400_000;
const START: number = Date.parse("2026-01-01T00:00:00Z");
const HEX = 16;
const HASH_LENGTH = 40;
// The first commit's counts; each later commit adds to them.
const FIRST_FILES = 10;
const FIRST_CODE = 1000;
const CODE_GROWTH = 37;
const FIRST_IMPORTS = 100;
const FIRST_COMMENTS = 50;
const FIRST_BLANKS = 80;
// Attributes that would make the page load something.
const LOADS_RESOURCE = /\b(?:src|href)=/u;

function snapshot(index: number, subject: string): Snapshot {
  const counts = {
    code: FIRST_CODE + index * CODE_GROWTH,
    import: FIRST_IMPORTS + index,
    comment: FIRST_COMMENTS + index,
    blank: FIRST_BLANKS + index,
  };
  return {
    commit: index.toString(HEX).padStart(HASH_LENGTH, "0"),
    date: new Date(START + index * DAY_MS).toISOString(),
    subject,
    files: FIRST_FILES + index,
    totals: counts,
    languages: new Map([
      ["TypeScript", { files: FIRST_FILES + index, counts }],
    ]),
  };
}

describe("renderReport", () => {
  test("shows the latest commit's totals", () => {
    const html = renderReport({
      snapshots: [snapshot(0, "First"), snapshot(1, "Second")],
      repository: "example",
      ref: "main",
    });

    expect(html).toContain("1,037");
    expect(html).toContain("2 commits from 2026-01-01 to 2026-01-02");
  });

  test("escapes commit subjects", () => {
    const html = renderReport({
      snapshots: [snapshot(0, "Fix <script>x</script> & y")],
      repository: "example",
      ref: "main",
    });

    expect(html).not.toContain("<script>x");
    expect(html).toContain("Fix &lt;script&gt;x&lt;/script&gt; &amp; y");
  });

  test("says when there is no history to measure", () => {
    const html = renderReport({
      snapshots: [],
      repository: "empty",
      ref: "main",
    });

    expect(html).toContain("empty at main has no commits to measure.");
  });

  test("fits a long history in the display budget, loading nothing", () => {
    const snapshots = Array.from({ length: LONG_HISTORY }, (_, index) =>
      snapshot(index, `Merge pull request #${index} from a/branch-name`),
    );
    const html = renderReport({ snapshots, repository: "big", ref: "main" });

    expect(html.length).toBeLessThan(DISPLAY_BUDGET);
    expect(html).not.toMatch(LOADS_RESOURCE);
    expect(html).toContain("Each point is the last commit of its quarter.");
  });

  test("cuts long subjects to one tooltip line", () => {
    const subject = "Merge ".repeat(SUBJECT_LIMIT);
    const html = renderReport({
      snapshots: [snapshot(0, subject)],
      repository: "example",
      ref: "main",
    });

    expect(html).toContain(
      `${subject.slice(0, SUBJECT_LIMIT - 1).trimEnd()}…"`,
    );
  });
});
