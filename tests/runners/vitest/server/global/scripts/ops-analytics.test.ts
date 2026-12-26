import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import type { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { z } from "zod";
import { scratchDatabase } from "#scripts/db/database-names.ts";
import { dropDatabase, resetDatabase } from "#scripts/db/local-databases.ts";
import { inheritedEnvironment } from "#scripts/node-environment.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import type { UserId } from "@/domain/shared/ids.ts";
import { openPool } from "@/server/shared/db/client.ts";

const OPS_DIR_SETTING = "DRUDGERY_DOWNFALL_OPS_DIR";
const EMAIL = "tracked-reader@example.test";
const ANSWER_THEN_RUN = `printf 'yes\\n' | "$0" "$@"`;

const SEVEN_DAYS = /^Since \d{4}-\d{2}-\d{2} \(UTC\), with test accounts$/mu;
const ONE_VIEW_ROW = /^page_views +1$/mu;
const TIMER_ROW = /^\/timer +1 +1$/mu;

const database = scratchDatabase("ops_analytics");
let opsDir = "";
let pool: Pool;
let account: UserId;

interface Run {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function command(script: string, args: readonly string[]): readonly string[] {
  return [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    join(ROOT, "scripts/ops", `${script}.ts`),
    ...args,
  ];
}

async function start(file: string, args: readonly string[]): Promise<Run> {
  const { status, stdout, stderr } = await subprocesses().run(file, args, {
    allowFailure: true,
    env: { ...inheritedEnvironment(), [OPS_DIR_SETTING]: opsDir },
  });
  return { status, stdout, stderr };
}

function run(script: string, ...args: readonly string[]): Promise<Run> {
  return start(process.execPath, command(script, args));
}

function runAndAnswerYes(
  script: string,
  ...args: readonly string[]
): Promise<Run> {
  return start("/bin/sh", [
    "-c",
    ANSWER_THEN_RUN,
    process.execPath,
    ...command(script, args),
  ]);
}

async function flags(): Promise<unknown> {
  const { rows } = await pool.query(
    'select is_admin as "isAdmin", is_test_account as "isTest" from users where id = $1',
    [account],
  );
  return z.array(z.unknown()).parse(rows).at(0);
}

async function savedViews(): Promise<number> {
  const { rows } = await pool.query(
    "select count(*)::integer as count from page_views",
  );
  return z.tuple([z.object({ count: z.number() })]).parse(rows)[0].count;
}

describe("the ops scripts for analytics", () => {
  beforeAll(async () => {
    await dropDatabase(database);
    await resetDatabase(database);
    pool = openPool(database.url);
    opsDir = scratchDirectory("pb-ops-analytics");
    await writeFile(
      join(opsDir, "preview.env"),
      `DATABASE_URL_UNPOOLED=${database.url}\n`,
      { mode: 0o600 },
    );
  });

  beforeEach(async () => {
    await pool.query("delete from users");
    account = sampleUserId();
    await pool.query("insert into users (id, email) values ($1, $2)", [
      account,
      EMAIL,
    ]);
    await pool.query(
      "insert into page_views (page_load_id, user_id, route, device) values (gen_random_uuid(), $1, '/timer', 'phone')",
      [account],
    );
  });

  afterAll(async () => {
    await pool.end();
    await rm(opsDir, { recursive: true, force: true });
    await dropDatabase(database);
  });

  test("mark and unmark a test account, without printing its address", async () => {
    const marked = await run("test-account", "preview", EMAIL.toUpperCase());

    expect(marked).toMatchObject({ status: 0, stderr: "" });
    expect(marked.stdout).toContain("Environment: preview\n");
    expect(marked.stdout).toContain(
      "Saved: the account now is a test account.",
    );
    expect(marked.stdout).toContain("Earlier totals stay as they were");
    expect(marked.stdout.toLowerCase()).not.toContain(EMAIL);
    await expect(flags()).resolves.toStrictEqual({
      isAdmin: false,
      isTest: true,
    });

    const again = await run("test-account", "preview", EMAIL);

    expect(again.stdout).toContain("Nothing changed");

    const unmarked = await run("test-account", "preview", EMAIL, "--off");

    expect(unmarked.stdout).toContain("can't be counted again");

    await expect(flags()).resolves.toStrictEqual({
      isAdmin: false,
      isTest: false,
    });
  });

  test("give and take back an admin's export", async () => {
    await expect(run("admin", "preview", EMAIL)).resolves.toMatchObject({
      status: 0,
    });
    await expect(flags()).resolves.toStrictEqual({
      isAdmin: true,
      isTest: false,
    });

    await run("admin", "preview", EMAIL, "--off");

    await expect(flags()).resolves.toStrictEqual({
      isAdmin: false,
      isTest: false,
    });
  });

  test("change nothing for an unknown address", async () => {
    const results = [
      await run("admin", "preview", "nobody@example.test"),
      await run("test-account", "preview", "nobody@example.test"),
      await runAndAnswerYes(
        "delete-tracking",
        "preview",
        "nobody@example.test",
      ),
    ];

    for (const { status, stdout, stderr } of results) {
      expect(status).toBe(1);
      expect(stderr).toBe(
        "Nothing changed: no account in preview has that address.\n",
      );
      expect(stdout).toBe("Environment: preview\n");
    }
    await expect(savedViews()).resolves.toBe(1);
  });

  test("delete an account's rows only after a yes", async () => {
    const refused = await run("delete-tracking", "preview", EMAIL);

    expect(refused.status).toBe(0);
    expect(refused.stdout).toMatch(ONE_VIEW_ROW);
    expect(refused.stdout).toContain("Nothing was deleted.");
    await expect(savedViews()).resolves.toBe(1);

    const deleted = await runAndAnswerYes("delete-tracking", "preview", EMAIL);

    expect(deleted).toMatchObject({ status: 0, stderr: "" });
    expect(deleted.stdout).toContain("None of these rows are left.");
    expect(deleted.stdout).not.toContain(EMAIL);
    await expect(savedViews()).resolves.toBe(0);
    await expect(flags()).resolves.toBeDefined();

    const empty = await run("delete-tracking", "preview", EMAIL);

    expect(empty.stdout).toContain("There is nothing to delete.");
  });

  test("print both reports", async () => {
    const usage = await run("usage-report", "preview", "--days", "1");

    expect(usage).toMatchObject({ status: 0, stderr: "" });
    expect(usage.stdout).toContain("Active accounts: 1\n");
    expect(usage.stdout).toMatch(TIMER_ROW);

    const health = await run("health-report", "preview", "--include-tests");

    expect(health).toMatchObject({ status: 0, stderr: "" });
    expect(health.stdout).toMatch(SEVEN_DAYS);
    expect(health.stdout).toContain("\nFailed actions\nNone.\n");
  });

  test("explain wrong input and stop", async () => {
    const results = [
      await run("admin", "staging", EMAIL),
      await run("test-account", "preview", ""),
      await run("delete-tracking", "preview", EMAIL, "--off"),
      await run("health-report", "preview", "--days", "0"),
      await run("usage-report", "preview", "--days", "91"),
      await run("usage-report", "", "--days", "7"),
    ];

    for (const { status, stderr } of results) {
      expect(status).toBe(2);
      expect(stderr).toContain("mise run ");
    }

    await expect(run("usage-report", "production")).resolves.toMatchObject({
      status: 1,
    });
  });

  test("never print an address when a query fails", async () => {
    await writeFile(
      join(opsDir, "development.env"),
      "DATABASE_URL=postgres://127.0.0.1:1/none\n",
    );
    const { status, stdout, stderr } = await run("admin", "development", EMAIL);

    expect(status).toBe(1);
    expect(stderr).not.toBe("");
    expect(stdout + stderr).not.toContain(EMAIL);
  });
});
