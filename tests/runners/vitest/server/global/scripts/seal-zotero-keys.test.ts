import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { scratchDatabase } from "#scripts/db/database-names.mts";
import { dropDatabase, resetDatabase } from "#scripts/db/local-databases.ts";
import { inheritedEnvironment } from "#scripts/node-environment.mts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { siteScript } from "#tests/runners/vitest/shared/site-script-test-kit.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import type { UserId } from "@/domain/shared/ids.ts";
import { openZoteroSecret, sealZoteroSecret } from "@/server/features/zotero/api/zotero-secret.ts";
import { openPool } from "@/server/shared/db/client.ts";

const SCRIPT = "scripts/ops/seal-zotero-keys.ts";
const OPS_DIR_SETTING = "DRUDGERY_DOWNFALL_OPS_DIR";
const SESSION_SECRET = "session-secret-of-the-sealing-test";
const KEY_SECRET = "zotero-key-secret-of-the-sealing-test";
const LOCK_DEADLINE_MS = 10_000;
const SEALED_WITH_KEY_SECRET = /^enc:v2:/u;
const ANY_KEY = /plain-api-key|enc:/u;

const database = scratchDatabase("ops_seal_zotero");
let opsDir = "";
let pool: Pool;

interface Run {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

async function run(...args: readonly string[]): Promise<Run> {
  const { status, stdout, stderr } = await subprocesses().run(
    process.execPath,
    siteScript(SCRIPT, ["production", ...args]),
    {
      allowFailure: true,
      env: { ...inheritedEnvironment(), [OPS_DIR_SETTING]: opsDir },
    },
  );
  return { status, stdout, stderr };
}

async function saveSettings(...lines: readonly string[]): Promise<void> {
  await writeFile(
    join(opsDir, "production.env"),
    [`DATABASE_URL_UNPOOLED=${database.url}`, ...lines, ""].join("\n"),
    { mode: 0o600 },
  );
}

async function store(stored: (owner: UserId) => Promise<string>): Promise<{
  readonly owner: UserId;
  readonly stored: string;
}> {
  const owner = sampleUserId();
  const value = await stored(owner);
  await pool.query("insert into users (id, email) values ($1, $2)", [
    owner,
    `${owner}@example.com`,
  ]);
  await pool.query(
    "insert into zotero_connections (user_id, zotero_user_id, username, api_key) values ($1, '1', 'reader', $2)",
    [owner, value],
  );
  return { owner, stored: value };
}

async function sealed(
  owner: UserId,
  apiKey: string,
  secrets: { readonly session: string; readonly key?: string },
): Promise<string> {
  vi.stubEnv("SESSION_SECRET", secrets.session);
  vi.stubEnv("ZOTERO_KEY_SECRET", secrets.key);
  return await sealZoteroSecret(apiKey, { kind: "connection", owner });
}

async function storedKeyOf(owner: UserId): Promise<string> {
  const { rows } = await pool.query(
    "select api_key as key from zotero_connections where user_id = $1",
    [owner],
  );
  return z.tuple([z.object({ key: z.string() })]).parse(rows)[0].key;
}

describe("sealing the stored Zotero keys again", () => {
  beforeAll(async () => {
    await dropDatabase(database);
    await resetDatabase(database);
    pool = openPool(database.url);
    opsDir = scratchDirectory("pb-ops-seal-zotero");
  });

  beforeEach(async () => {
    await pool.query("delete from users");
    await saveSettings(`SESSION_SECRET=${SESSION_SECRET}`, `ZOTERO_KEY_SECRET=${KEY_SECRET}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await pool.end();
    await rm(opsDir, { recursive: true, force: true });
    await dropDatabase(database);
  });

  test("counts, seals plain and earlier keys once, leaves what it can't open, and prints no key", async () => {
    const plain = await store(() => Promise.resolve("plain-api-key"));
    const earlier = await store((owner) =>
      sealed(owner, "earlier-api-key", { session: SESSION_SECRET }),
    );
    const current = await store((owner) =>
      sealed(owner, "current-api-key", {
        session: SESSION_SECRET,
        key: KEY_SECRET,
      }),
    );
    const unreadable = await store((owner) =>
      sealed(owner, "unreadable-api-key", { session: "a-lost-session-secret" }),
    );
    const all = [plain, earlier, current, unreadable];

    await expect(run("--count")).resolves.toStrictEqual({
      status: 0,
      stdout:
        "Environment: production\nPlain text: 1\nSealed with SESSION_SECRET: 2\nSealed with ZOTERO_KEY_SECRET: 1\n",
      stderr: "",
    });
    await expect(Promise.all(all.map(({ owner }) => storedKeyOf(owner)))).resolves.toStrictEqual(
      all.map(({ stored }) => stored),
    );

    await expect(run()).resolves.toStrictEqual({
      status: 0,
      stdout:
        "Environment: production\nSealed with ZOTERO_KEY_SECRET now: 2\nSealed with ZOTERO_KEY_SECRET before: 1\nChanged by the site meanwhile, so run this again: 0\nLeft, because these secrets can't open them: 1\n",
      stderr: "",
    });

    vi.stubEnv("SESSION_SECRET", "the-next-session-secret");
    vi.stubEnv("ZOTERO_KEY_SECRET", KEY_SECRET);
    const resealed = await Promise.all(
      [plain, earlier, current].map(({ owner }) => storedKeyOf(owner)),
    );

    expect(resealed).toStrictEqual([
      expect.stringMatching(SEALED_WITH_KEY_SECRET),
      expect.stringMatching(SEALED_WITH_KEY_SECRET),
      current.stored,
    ]);
    await expect(
      Promise.all(
        [plain, earlier].map(async ({ owner }) =>
          openZoteroSecret(await storedKeyOf(owner), {
            kind: "connection",
            owner,
          }),
        ),
      ),
    ).resolves.toStrictEqual(["plain-api-key", "earlier-api-key"]);
    await expect(storedKeyOf(unreadable.owner)).resolves.toBe(unreadable.stored);

    await expect(run()).resolves.toMatchObject({
      status: 0,
      stdout: expect.stringContaining("now: 0\nSealed with ZOTERO_KEY_SECRET before: 3\n"),
    });
    await expect(
      Promise.all([plain, earlier, current].map(({ owner }) => storedKeyOf(owner))),
    ).resolves.toStrictEqual(resealed);
  });

  test("keeps a key that the site saves while it runs", async () => {
    const { owner } = await store(() => Promise.resolve("plain-api-key"));
    const site = await pool.connect();
    try {
      await site.query("begin");
      await site.query(
        "update zotero_connections set api_key = 'newer-api-key' where user_id = $1",
        [owner],
      );
      const sealing = run();
      await vi.waitFor(
        async () => {
          const { rowCount } = await pool.query(
            "select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'",
          );
          if (rowCount !== 1) {
            throw new Error("The script never waited for the site's write");
          }
        },
        { timeout: LOCK_DEADLINE_MS },
      );
      await site.query("commit");

      await expect(sealing).resolves.toMatchObject({
        status: 0,
        stdout: expect.stringContaining("Changed by the site meanwhile, so run this again: 1\n"),
      });
    } finally {
      site.release();
    }

    await expect(storedKeyOf(owner)).resolves.toBe("newer-api-key");
  });

  test("changes nothing with a ZOTERO_KEY_SECRET that isn't the site's", async () => {
    await store((other) =>
      sealed(other, "current-api-key", {
        session: SESSION_SECRET,
        key: "the-key-secret-of-the-site",
      }),
    );
    const { owner } = await store(() => Promise.resolve("plain-api-key"));

    await expect(run()).resolves.toMatchObject({
      status: 1,
      stdout: "Environment: production\n",
      stderr: expect.stringContaining("Nothing changed"),
    });
    await expect(storedKeyOf(owner)).resolves.toBe("plain-api-key");
  });

  test("prints no key when the database refuses one", async () => {
    const { owner } = await store(() => Promise.resolve("plain-api-key"));
    await pool.query(
      "alter table zotero_connections add constraint refuses_sealed check (api_key not like 'enc:%')",
    );
    try {
      const { status, stdout, stderr } = await run();

      expect({ status, stdout }).toStrictEqual({
        status: 1,
        stdout: "Environment: production\n",
      });
      expect(stderr).toContain("[app-error] failed in ops:seal-zotero-keys");
      expect(stderr).toContain("refuses_sealed");
      expect(stderr).not.toMatch(ANY_KEY);
      expect(stderr).not.toContain(owner);
    } finally {
      await pool.query("alter table zotero_connections drop constraint refuses_sealed");
    }
    await expect(storedKeyOf(owner)).resolves.toBe("plain-api-key");
  });

  test.for([
    ["SESSION_SECRET", "ZOTERO_KEY_SECRET", KEY_SECRET],
    ["ZOTERO_KEY_SECRET", "SESSION_SECRET", SESSION_SECRET],
  ] as const)(
    "changes nothing without %s, and counts without it",
    async ([missing, present, value]) => {
      const { owner } = await store(() => Promise.resolve("plain-api-key"));
      await saveSettings(`${missing}=""`, `${present}=${value}`);

      await expect(run()).resolves.toMatchObject({
        status: 1,
        stdout: "Environment: production\n",
        stderr: expect.stringContaining(`has no ${missing}.`),
      });
      await expect(storedKeyOf(owner)).resolves.toBe("plain-api-key");
      await expect(run("--count")).resolves.toMatchObject({
        status: 0,
        stdout: expect.stringContaining("Plain text: 1\n"),
      });
    },
  );
});
