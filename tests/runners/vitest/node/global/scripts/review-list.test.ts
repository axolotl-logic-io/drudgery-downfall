import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";
import type { API_ComponentEntry } from "storybook/internal/types";
import { createServer } from "vite";
import { beforeEach, describe, expect, onTestFinished, test } from "vitest";
import {
  readReviewList,
  reviewListFolder,
  reviewListPlugin,
  writeReviewEntry,
} from "#.storybook/review-list.mts";
import { REVIEW_LIST_URL } from "#.storybook/review-list-url.ts";
import { markOf } from "#.storybook/story-mark.ts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { ROOT } from "@/cli/base/repository-root.mts";

const HOME = "pages-home--default";
const TO_REVIEW = { note: "The new heading", reviewed: false };
const WRITERS = 6;
const WRITES = 40;

// Each process marks its own stories, and one story that they all mark.
const WRITER = `
  import { reviewListFolder, writeReviewEntry } from "${join(ROOT, ".storybook/review-list.mts")}";
  const [checkout, writer, writes] = process.argv.slice(1);
  const folder = reviewListFolder(checkout);
  for (let write = 0; write < Number(writes); write += 1) {
    const entry = { note: writer.repeat(5000), reviewed: false };
    writeReviewEntry(folder, \`page-\${writer}--\${write}\`, entry);
    writeReviewEntry(folder, "page-shared--default", entry);
  }
`;

let main = "";
let worktree = "";

async function git(...args: string[]): Promise<void> {
  await subprocesses().run("git", ["-C", main, ...args]);
}

beforeEach(async () => {
  const work = scratchDirectory("review-list");
  onTestFinished(() => rmSync(work, { recursive: true, force: true }));
  main = join(work, "main");
  worktree = join(work, "worktree");
  await subprocesses().run("git", ["init", "--quiet", main]);
  const author = ["-c", "user.name=Test", "-c", "user.email=test@example.test"];
  await git(...author, "commit", "--quiet", "--allow-empty", "--no-gpg-sign", "-m", "Start");
  await git("worktree", "add", "--quiet", "--detach", worktree);
});

async function storybookAddress(checkout: string): Promise<string> {
  const server = await createServer({
    configFile: false,
    root: checkout,
    logLevel: "silent",
    plugins: [reviewListPlugin(checkout)],
    server: { host: "127.0.0.1", port: 0 },
  });
  onTestFinished(() => server.close());
  await server.listen();
  return new URL(REVIEW_LIST_URL, server.resolvedUrls?.local[0]).href;
}

async function review(address: string, story: string, note: string): Promise<unknown> {
  const query = new URLSearchParams({ story, note, reviewed: "true" });
  return (await fetch(`${address}?${query}`, { method: "POST" })).json();
}

describe("the review list", () => {
  test("is empty in a fresh clone", () => {
    expect(readReviewList(reviewListFolder(main))).toStrictEqual({});
  });

  test("is the same in every worktree, and outlasts them", async () => {
    writeReviewEntry(reviewListFolder(worktree), HOME, TO_REVIEW);
    const address = await storybookAddress(main);

    await expect((await fetch(address)).json()).resolves.toStrictEqual({ [HOME]: TO_REVIEW });
    await expect(review(address, HOME, TO_REVIEW.note)).resolves.toStrictEqual({
      [HOME]: { ...TO_REVIEW, reviewed: true },
    });
    expect(readReviewList(reviewListFolder(worktree))).toStrictEqual({
      [HOME]: { ...TO_REVIEW, reviewed: true },
    });

    await git("worktree", "remove", worktree);

    expect(readReviewList(reviewListFolder(main))).toStrictEqual({
      [HOME]: { ...TO_REVIEW, reviewed: true },
    });
  });

  test("keeps a newer change, or an unknown story, from being marked as reviewed", async () => {
    const list = { [HOME]: { note: "A newer change", reviewed: false } };
    writeReviewEntry(reviewListFolder(worktree), HOME, list[HOME]);
    const address = await storybookAddress(main);

    await expect(review(address, HOME, TO_REVIEW.note)).resolves.toStrictEqual(list);
    await expect(review(address, "../../config", "")).resolves.toStrictEqual(list);
  });

  test("keeps every mark when worktrees write at the same time", async () => {
    const folder = reviewListFolder(main);
    const writers = Array.from({ length: WRITERS }, (_, writer) =>
      subprocesses().run(process.execPath, [
        "--input-type=module",
        "--eval",
        WRITER,
        writer % 2 === 0 ? main : worktree,
        String(writer),
        String(WRITES),
      ]),
    );
    let writing = true;
    const written = Promise.all(writers).finally(() => {
      writing = false;
    });
    while (writing) {
      // It throws if a file is only partly written.
      readReviewList(folder);
      await wait(1);
    }
    await written;

    expect(Object.keys(readReviewList(folder))).toHaveLength(WRITERS * WRITES + 1);
    expect(readdirSync(folder).filter((name) => !name.endsWith(".json"))).toStrictEqual([]);
  });
});

describe(markOf, () => {
  const component: API_ComponentEntry = {
    type: "component",
    id: "pages-home",
    name: "Home",
    depth: 1,
    tags: [],
    children: [HOME, "pages-home--empty"],
  };

  test("ignores a story that only another worktree has", () => {
    const elsewhere = { "pages-home--new": TO_REVIEW };

    expect(markOf(elsewhere, component)).toBeUndefined();
    expect(markOf({ ...elsewhere, [HOME]: { ...TO_REVIEW, reviewed: true } }, component)).toBe("✓");
  });

  test("asks for a review until every listed story has one", () => {
    const list = { [HOME]: { ...TO_REVIEW, reviewed: true }, "pages-home--empty": TO_REVIEW };

    expect(markOf(list, component)).toBe("?");
  });
});
