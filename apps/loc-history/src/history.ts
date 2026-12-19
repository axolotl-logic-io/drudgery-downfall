// Measures the source lines of a Git repository at every commit on the
// first-parent line of a ref: the commits that landed on that branch, such as
// each merged pull request, without the commits inside merged branches.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { countFile, mayCount } from "./line-counts.ts";

interface CodeCounts {
  readonly files: number;
  readonly lines: number;
}

interface DirectoryTotals {
  readonly production: CodeCounts;
  readonly tests: CodeCounts;
}

interface Snapshot {
  readonly commit: string;
  // The committer date, in ISO 8601 with the committer's offset.
  readonly date: string;
  readonly subject: string;
  readonly production: CodeCounts;
  readonly tests: CodeCounts;
  readonly directories: ReadonlyMap<string, DirectoryTotals>;
}

interface Commit {
  readonly hash: string;
  readonly date: string;
  readonly subject: string;
}

interface TreeFile {
  readonly blob: string;
  readonly path: string;
}

const run = promisify(execFile);
// Trees of large repositories run to megabytes; git's output must fit in
// 256 MiB.
const MAX_GIT_OUTPUT = 268_435_456;
const TREE_READERS = 8;
// One git log or ls-tree call finishes in well under a second; a stuck one
// fails the report rather than hanging it.
const GIT_CALL_TIMEOUT_MS = 60_000;
// Reading every blob of a large history takes longer than one call.
const BLOB_READ_TIMEOUT_MS = 600_000;
const FIELD = "\u0000";
// Each commit's hash, ISO committer date and subject, split by NUL bytes.
const COMMIT_FORMAT = ["%H", "%cI", "%s"].join("%x00");
const NEWLINE = 0x0a;
const TREE_ENTRY =
  /^(?<mode>\d+) (?<type>\w+) (?<blob>[0-9a-f]+) +(?<size>\d+|-)\t(?<path>.*)$/su;
const BLOB_HEADER = /^(?<blob>[0-9a-f]+) (?<type>\w+)(?: (?<size>\d+))?$/u;
const SYMLINK_MODE = "120000";
const APPS_SEGMENT = "apps";
const WEB_SEGMENT = "web";
const WEB_SRC_SEGMENT = "src";
const WEB_TEST_SEGMENT = "test";
const APPS_DEPTH = 2;
const WEB_SUBDIR_DEPTH = 3;
const WEB_CHILD_DEPTH = 4;
const TEST_DIRECTORY = /(?:^|\/)(?:test|tests|__tests__|e2e)\//u;
const TEST_FILE = /\.(?:test|spec)\.(?!json$)[^./]+$/u;
const EMPTY_COUNTS: CodeCounts = { files: 0, lines: 0 };

function directoryOf(filePath: string): string {
  const parts = filePath.split("/");
  const [top, second, third, fourth] = parts;
  if (parts.length <= 1 || top === undefined || top === "") {
    return "/";
  }
  if (
    top === APPS_SEGMENT &&
    second !== undefined &&
    parts.length > APPS_DEPTH
  ) {
    if (second === WEB_SEGMENT) {
      if (
        (third === WEB_SRC_SEGMENT || third === WEB_TEST_SEGMENT) &&
        parts.length > WEB_SUBDIR_DEPTH
      ) {
        if (fourth !== undefined && parts.length > WEB_CHILD_DEPTH) {
          return `/${APPS_SEGMENT}/${WEB_SEGMENT}/${third}/${fourth}`;
        }
        return `/${APPS_SEGMENT}/${WEB_SEGMENT}/${third}`;
      }
      return `/${APPS_SEGMENT}/${WEB_SEGMENT}`;
    }
    return `/${APPS_SEGMENT}/${second}`;
  }
  return `/${top}`;
}

function isTestFile(filePath: string): boolean {
  return TEST_DIRECTORY.test(filePath) || TEST_FILE.test(filePath);
}

function addCount(counts: CodeCounts, lines: number): CodeCounts {
  return {
    files: counts.files + 1,
    lines: counts.lines + lines,
  };
}

async function git(
  repository: string,
  args: readonly string[],
): Promise<string> {
  const { stdout } = await run("git", ["-C", repository, ...args], {
    encoding: "utf8",
    maxBuffer: MAX_GIT_OUTPUT,
    timeout: GIT_CALL_TIMEOUT_MS,
  });
  return stdout;
}

async function firstParentCommits(
  repository: string,
  ref: string,
): Promise<Commit[]> {
  const log = await git(repository, [
    "log",
    "--first-parent",
    "--reverse",
    `--format=${COMMIT_FORMAT}`,
    ref,
    "--",
  ]);
  const commits: Commit[] = [];
  for (const line of log.split("\n")) {
    const [hash, date, subject] = line.split(FIELD);
    if (hash !== undefined && date !== undefined && hash !== "") {
      commits.push({ hash, date, subject: subject ?? "" });
    }
  }
  return commits;
}

function blobKey(file: TreeFile): string {
  return `${file.blob}${FIELD}${file.path}`;
}

async function sourceFiles(
  repository: string,
  commit: string,
): Promise<TreeFile[]> {
  const tree = await git(repository, [
    "ls-tree",
    "-r",
    "-z",
    "--long",
    "--full-tree",
    commit,
  ]);
  const files: TreeFile[] = [];
  for (const entry of tree.split(FIELD)) {
    const groups = TREE_ENTRY.exec(entry)?.groups;
    const { mode, type, blob, size, path } = groups ?? {};
    if (
      type === "blob" &&
      mode !== SYMLINK_MODE &&
      blob !== undefined &&
      path !== undefined &&
      mayCount(path, Number(size))
    ) {
      files.push({ blob, path });
    }
  }
  return files;
}

// Reads every commit's tree, a few at a time.
async function commitTrees(
  repository: string,
  commits: readonly Commit[],
): Promise<TreeFile[][]> {
  const trees: TreeFile[][] = [];
  let next = 0;
  // Each reader takes the next unread commit until none are left.
  async function reader(): Promise<void> {
    const index = next;
    next += 1;
    const commit = commits[index];
    if (commit === undefined) {
      return;
    }
    trees[index] = await sourceFiles(repository, commit.hash);
    await reader();
  }
  await Promise.all(Array.from({ length: TREE_READERS }, reader));
  return trees;
}

// Reads each file's blob once, however many commits hold it, and counts its
// lines as it arrives, so no more than one blob is held at a time.
function countBlobs(
  repository: string,
  files: readonly TreeFile[],
): Promise<Map<string, number | undefined>> {
  const counted = new Map<string, number | undefined>();
  const child = spawn("git", ["-C", repository, "cat-file", "--batch"], {
    stdio: ["pipe", "pipe", "pipe"],
    timeout: BLOB_READ_TIMEOUT_MS,
  });
  let pending = Buffer.alloc(0);
  let index = 0;
  let stderr = "";

  // Takes the next whole blob off the output, if it has all arrived.
  function takeBlob(): boolean {
    const headerEnd = pending.indexOf(NEWLINE);
    if (headerEnd === -1) {
      return false;
    }
    const header = BLOB_HEADER.exec(pending.subarray(0, headerEnd).toString());
    const { type, size } = header?.groups ?? {};
    // A missing object is a header line alone; an object ends in a newline.
    let next = headerEnd + 1;
    const start = next;
    if (size !== undefined) {
      next = start + Number(size) + 1;
    }
    if (pending.length < next) {
      return false;
    }
    const file = files[index];
    index += 1;
    if (file !== undefined) {
      let count: number | undefined;
      if (type === "blob") {
        const text = pending.subarray(start, next - 1).toString("utf8");
        count = countFile(file.path, text);
      }
      counted.set(blobKey(file), count);
    }
    pending = pending.subarray(next);
    return true;
  }

  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.stdout.on("data", (chunk: Buffer) => {
      pending = Buffer.concat([pending, chunk]);
      while (takeBlob()) {
        // Each call consumes one blob.
      }
    });
    child.on("close", (code, signal) => {
      if (code === 0 && index === files.length) {
        resolve(counted);
        return;
      }
      const exit = String(code ?? signal);
      reject(new Error(`git cat-file failed (exit ${exit}): ${stderr}`));
    });
    child.stdin.end(files.map((file) => `${file.blob}\n`).join(""));
  });
}

function snapshotOf(
  commit: Commit,
  files: readonly TreeFile[],
  counted: ReadonlyMap<string, number | undefined>,
): Snapshot {
  const directories = new Map<string, DirectoryTotals>();
  let production = EMPTY_COUNTS;
  let tests = EMPTY_COUNTS;
  for (const file of files) {
    const count = counted.get(blobKey(file));
    if (count !== undefined) {
      const directory = directoryOf(file.path);
      const current = directories.get(directory) ?? {
        production: EMPTY_COUNTS,
        tests: EMPTY_COUNTS,
      };
      if (isTestFile(file.path)) {
        tests = addCount(tests, count);
        directories.set(directory, {
          production: current.production,
          tests: addCount(current.tests, count),
        });
      } else {
        production = addCount(production, count);
        directories.set(directory, {
          production: addCount(current.production, count),
          tests: current.tests,
        });
      }
    }
  }
  return {
    commit: commit.hash,
    date: commit.date,
    subject: commit.subject,
    production,
    tests,
    directories,
  };
}

// One snapshot per first-parent commit of `ref`, oldest first. Rejects when
// `repository` isn't a Git repository or `ref` names no commit.
async function measureHistory(
  repository: string,
  ref: string,
): Promise<Snapshot[]> {
  const commits = await firstParentCommits(repository, ref);
  const trees = await commitTrees(repository, commits);
  const unique = new Map<string, TreeFile>();
  for (const tree of trees) {
    for (const file of tree) {
      unique.set(blobKey(file), file);
    }
  }
  const counted = await countBlobs(repository, [...unique.values()]);
  return commits.map((commit, index) =>
    snapshotOf(commit, trees[index] ?? [], counted),
  );
}

export type { CodeCounts, DirectoryTotals, Snapshot };
export { directoryOf, isTestFile, measureHistory };
