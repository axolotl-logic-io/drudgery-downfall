import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { scratchDirectory } from "../../../web/test/support/scratch-directory.mts";
import { subprocesses } from "../../../web/test/support/subprocess-test-kit.mts";
import { measureHistory } from "../../src/history.ts";

// Git reads no user or system settings, and every commit has a fixed date.
const GIT_ENV = {
  PATH: "/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Fixture",
  GIT_AUTHOR_EMAIL: "fixture@example.test",
  GIT_COMMITTER_NAME: "Fixture",
  GIT_COMMITTER_EMAIL: "fixture@example.test",
};

let repository: string;

async function git(args: readonly string[], day = "2026-01-01"): Promise<void> {
  const date = `${day}T12:00:00Z`;
  await subprocesses().run("git", args, {
    cwd: repository,
    env: {
      ...GIT_ENV,
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    },
  });
}

async function write(file: string, text: string): Promise<void> {
  const target = path.join(repository, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
}

// main: add a.ts and notes.md, then merge a branch that adds b.sh, then
// remove a.ts. The branch's own commit is not on main's first-parent line.
async function buildFixture(): Promise<void> {
  await git(["init", "--quiet", "--initial-branch=main"]);
  await write("src/a.ts", 'import { b } from "./b.ts";\n\n// Add.\nb();\n');
  await write("notes.md", "# Notes\n");
  await git(["add", "."]);
  await git(["commit", "--quiet", "-m", "Add a"]);
  await git(["switch", "--quiet", "-c", "feature"]);
  await write("scripts/b.sh", "#!/bin/sh\necho b\n");
  await git(["add", "."]);
  await git(["commit", "--quiet", "-m", "Add b"], "2026-01-02");
  await git(["switch", "--quiet", "main"]);
  await git(
    ["merge", "--quiet", "--no-ff", "-m", "Merge feature", "feature"],
    "2026-01-03",
  );
  await git(["rm", "--quiet", "src/a.ts"]);
  await git(["commit", "--quiet", "-m", "Remove a"], "2026-01-04");
}

describe("measureHistory", () => {
  beforeEach(async () => {
    repository = scratchDirectory("loc-history");
    await buildFixture();
  });

  afterEach(async () => {
    await rm(repository, { recursive: true, force: true });
  });

  test("measures each commit on the branch's first-parent line", async () => {
    const snapshots = await measureHistory(repository, "main");

    expect(
      snapshots.map(({ subject, date, files, totals, languages }) => ({
        subject,
        date,
        files,
        totals,
        languages: [...languages.keys()].sort(),
      })),
    ).toStrictEqual([
      {
        subject: "Add a",
        date: "2026-01-01T12:00:00Z",
        files: 1,
        totals: { code: 1, import: 1, comment: 1, blank: 1 },
        languages: ["TypeScript"],
      },
      {
        subject: "Merge feature",
        date: "2026-01-03T12:00:00Z",
        files: 2,
        totals: { code: 2, import: 1, comment: 2, blank: 1 },
        languages: ["Shell", "TypeScript"],
      },
      {
        subject: "Remove a",
        date: "2026-01-04T12:00:00Z",
        files: 1,
        totals: { code: 1, import: 0, comment: 1, blank: 0 },
        languages: ["Shell"],
      },
    ]);
  });

  test("rejects a ref that names no commit", async () => {
    await expect(measureHistory(repository, "missing")).rejects.toThrow(
      "missing",
    );
  });
});
