import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { ROOT } from "../src/cli/base/repository-root.mts";
import { hasCode } from "../src/shared/has-code.ts";
import { REVIEW_LIST_URL, type ReviewEntry, type ReviewList } from "./review-list-url.ts";

const ENTRY_FILE = /\.json$/u;

/**
 * The folder that holds the list, with one file for each story. It is in the
 * Git folder that every worktree shares, so it outlasts a merged worktree.
 */
function reviewListFolder(checkout: string = ROOT): string {
  const shared = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd: checkout,
    encoding: "utf8",
  });
  return join(shared.trim(), "review-list");
}

function entryFiles(folder: string): readonly string[] {
  try {
    return readdirSync(folder).filter((name) => ENTRY_FILE.test(name));
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      return [];
    }
    throw error;
  }
}

/** It can name stories that only another worktree has. */
function readReviewList(folder: string): ReviewList {
  return Object.fromEntries(
    entryFiles(folder).map((name) => [
      name.replace(ENTRY_FILE, ""),
      JSON.parse(readFileSync(join(folder, name), "utf8")),
    ]),
  );
}

/** Writes only this story's file, so that worktrees can write at the same time. */
function writeReviewEntry(folder: string, storyId: string, entry: ReviewEntry): void {
  mkdirSync(folder, { recursive: true });
  // The file changes in one step, so nobody reads half of it.
  const next = join(folder, `${randomUUID()}.next`);
  writeFileSync(next, `${JSON.stringify(entry, null, 2)}\n`);
  renameSync(next, join(folder, `${storyId}.json`));
}

/**
 * Lets Storybook's sidebar read the list, and mark a story with
 * `?story=ID&note=NOTE&reviewed=true`. The note must be the current one, so
 * that nobody marks a newer change as reviewed before they see it.
 */
function reviewListPlugin(checkout: string = ROOT): Plugin {
  return {
    name: "review-list",
    configureServer(server): void {
      let folder: string | undefined;
      server.middlewares.use(REVIEW_LIST_URL, (request, response) => {
        folder ??= reviewListFolder(checkout);
        if (request.method === "POST") {
          const { searchParams } = new URL(request.url ?? "", "http://localhost");
          const storyId = searchParams.get("story") ?? "";
          const note = searchParams.get("note");
          if (note !== null && readReviewList(folder)[storyId]?.note === note) {
            const reviewed = searchParams.get("reviewed") === "true";
            writeReviewEntry(folder, storyId, { note, reviewed });
          }
        }
        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-store");
        response.end(JSON.stringify(readReviewList(folder)));
      });
    },
  };
}

export { readReviewList, reviewListFolder, reviewListPlugin, writeReviewEntry };
