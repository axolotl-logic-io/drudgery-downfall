#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { readReviewList, writeReviewList } from "../../.storybook/review-list.mts";
import { ROOT } from "../../src/cli/base/repository-root.mts";

const USAGE = `Marks stories as needing review in this checkout's Storybook.

Usage: npx needs-review NOTE STORY_ID...

NOTE says what to look at. STORY_ID is the end of a story's address in
Storybook, such as pages-home--default.`;

/** The IDs of this checkout's stories. Storybook doesn't have to be running. */
function currentStoryIds(): ReadonlySet<string> {
  const folder = mkdtempSync(join(tmpdir(), "needs-review-"));
  try {
    const file = join(folder, "index.json");
    execFileSync(
      join(ROOT, "node_modules/.bin/storybook"),
      ["index", "--quiet", "--disable-telemetry", "--output-file", file],
      { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] },
    );
    const { entries }: { entries: Record<string, { type: string }> } = JSON.parse(
      readFileSync(file, "utf8"),
    );
    return new Set(Object.keys(entries).filter((id) => entries[id]?.type === "story"));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

function markForReview(note: string, storyIds: readonly string[]): void {
  const known = currentStoryIds();
  const unknown = storyIds.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    console.error(`No story has this ID: ${unknown.join(", ")}. Nothing was marked.`);
    process.exitCode = 1;
    return;
  }
  const kept = Object.entries(readReviewList()).filter(([id]) => known.has(id));
  const marked = storyIds.map((id) => [id, { note, reviewed: false }] as const);
  writeReviewList(Object.fromEntries([...kept, ...marked]));
  console.log(`Marked for review: ${storyIds.join(", ")}`);
}

const [note, ...storyIds] = process.argv.slice(2);
if (note === undefined || storyIds.length === 0) {
  console.error(USAGE);
  process.exitCode = 1;
} else {
  markForReview(note, storyIds);
}
