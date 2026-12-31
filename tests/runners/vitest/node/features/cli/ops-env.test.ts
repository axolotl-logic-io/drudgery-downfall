import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, onTestFinished, test } from "vitest";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { CommandError } from "@/cli/base/command-error.ts";
import { link } from "@/cli/drudgery-ops/features/env/link.ts";
import { pullEnvironment } from "@/cli/drudgery-ops/features/env/pull.ts";
import type { VercelCheckout } from "@/cli/drudgery-ops/features/env/vercel-checkout.ts";

const PERMISSIONS = 0o777;
const REFUSAL = /^Refusing to pull secrets into the checkout/u;
const LINK_CALL = "link --yes --project drudgery-downfall --scope modest-progress";

// It writes down each call, and the mode of the file while it writes it.
const VERCEL = `#!/bin/sh
here="$(dirname "$0")"
echo "$PWD|$*" >> "$here/calls"
case "$1" in
  link) mkdir -p .vercel && echo '{}' > .vercel/project.json ;;
  env)
    printf 'DATABASE_URL=postgres://secret-value\\nSESSION_SECRET=test-session-secret-value\\n' > "$3"
    ls -l "$3" | cut -c 1-10 > "$here/mode"
    ;;
esac
[ ! -e "$here/fails" ]
`;

let work = "";
let checkout: VercelCheckout;

function calls(): readonly string[] {
  const file = join(work, "calls");
  return existsSync(file) ? readFileSync(file, "utf8").trimEnd().split("\n") : [];
}

function modeOf(path: string): number {
  return statSync(path).mode % (PERMISSIONS + 1);
}

describe("drudgery-ops env", () => {
  beforeEach(() => {
    const folder = realpathSync(scratchDirectory("ops-env"));
    work = folder;
    onTestFinished(() => {
      rmSync(folder, { recursive: true, force: true });
    });
    checkout = { root: join(work, "repo"), vercel: join(work, "vercel") };
    mkdirSync(checkout.root);
    writeFileSync(checkout.vercel, VERCEL);
    chmodSync(checkout.vercel, 0o700);
  });

  test("links the checkout to the site's project", async () => {
    await link(checkout);

    expect(calls()).toStrictEqual([`${checkout.root}|${LINK_CALL}`]);
  });

  test("links first, then pulls to a private file and prints only the names", async () => {
    const folder = join(work, "ops");
    const file = join(folder, "production.env");

    const answer = await pullEnvironment(checkout, "production", folder);

    expect(calls()).toStrictEqual([
      `${checkout.root}|${LINK_CALL}`,
      `${checkout.root}|env pull ${file} --environment=production --yes`,
    ]);
    expect(answer.text).toContain("DATABASE_URL SESSION_SECRET");
    expect(JSON.stringify(answer)).not.toContain("secret-value");
    expect(readFileSync(join(work, "mode"), "utf8")).toBe("-rw-------\n");
    expect(modeOf(file)).toBe(0o600);
    expect(modeOf(folder)).toBe(0o700);

    await pullEnvironment(checkout, "preview", folder);

    expect(calls().slice(2)).toStrictEqual([
      `${checkout.root}|env pull ${join(folder, "preview.env")} --environment=preview --yes`,
    ]);
  });

  test("refuses a folder in this checkout or another", async () => {
    const sibling = join(work, "sibling");
    await subprocesses().run("git", ["init", "--quiet", sibling]);
    symlinkSync(checkout.root, join(work, "alias"));

    for (const parent of [checkout.root, sibling, join(work, "alias")]) {
      const folder = join(parent, "secrets");

      await expect(pullEnvironment(checkout, "production", folder)).rejects.toThrow(REFUSAL);
      expect(existsSync(folder)).toBe(false);
    }
    expect(calls()).toStrictEqual([]);
  });

  test("replaces a symbolic link instead of writing through it", async () => {
    const folder = join(work, "ops");
    const file = join(folder, "production.env");
    const leak = join(checkout.root, "leak.env");
    mkdirSync(folder);
    writeFileSync(leak, "untouched");
    symlinkSync(leak, file);

    await pullEnvironment(checkout, "production", folder);

    expect(lstatSync(file).isSymbolicLink()).toBe(false);
    expect(readFileSync(leak, "utf8")).toBe("untouched");
  });

  test("fails when vercel fails, and keeps what it wrote private", async () => {
    const folder = join(work, "ops");
    const file = join(folder, "production.env");
    mkdirSync(folder);
    mkdirSync(join(checkout.root, ".vercel"));
    writeFileSync(join(checkout.root, ".vercel/project.json"), "{}");
    writeFileSync(file, "OLD=1\n", { mode: 0o644 });
    writeFileSync(join(work, "fails"), "");

    await expect(pullEnvironment(checkout, "production", folder)).rejects.toThrow(CommandError);
    expect(modeOf(file)).toBe(0o600);
  });
});
