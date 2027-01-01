import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { ROOT } from "../src/cli/base/repository-root.mts";
import { REVIEW_LIST_URL, type ReviewList } from "./review-list-url.ts";

// Git ignores the list, so each checkout has its own.
const LIST_PATH = join(ROOT, ".storybook/review-list.json");

function readReviewList(): ReviewList {
  try {
    return JSON.parse(readFileSync(LIST_PATH, "utf8"));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

function writeReviewList(list: ReviewList): void {
  writeFileSync(LIST_PATH, `${JSON.stringify(list, null, 2)}\n`);
}

/** Lets Storybook's sidebar read the list, and mark a story with `?story=ID&reviewed=true`. */
function reviewListPlugin(): Plugin {
  return {
    name: "review-list",
    configureServer(server): void {
      server.middlewares.use(REVIEW_LIST_URL, (request, response) => {
        const list = readReviewList();
        if (request.method === "POST") {
          const { searchParams } = new URL(request.url ?? "", "http://localhost");
          const storyId = searchParams.get("story") ?? "";
          const entry = list[storyId];
          if (entry !== undefined) {
            list[storyId] = { ...entry, reviewed: searchParams.get("reviewed") === "true" };
            writeReviewList(list);
          }
        }
        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-store");
        response.end(JSON.stringify(list));
      });
    },
  };
}

export { readReviewList, reviewListPlugin, writeReviewList };
