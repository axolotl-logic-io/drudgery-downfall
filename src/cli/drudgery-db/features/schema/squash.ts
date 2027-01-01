import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { reconstruct } from "drizzle-kit/api-postgres";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { checkSchema } from "@/cli/drudgery-db/features/schema/check.ts";
import { type LocalDatabase, localDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { digestOf, REPLACED_FILE } from "@/cli/shared/migrations.ts";
import { createSubprocesses } from "@/cli/shared/subprocesses.ts";
import { systemNow } from "@/shared/clock.ts";

const FOLDER = join(ROOT, "drizzle");
const DUMP_BUDGET = { name: "database dump", timeout: 60_000 };
const NO_PARENT = "00000000-0000-0000-0000-000000000000";
const TIME_SEPARATORS = /[^\d]/gu;
const SECONDS_LENGTH = 14;

// Settings of the dump's own session, comments, and psql's commands.
const DUMP_ONLY = /^(?:--.*|SET .*|SELECT pg_catalog\.set_config.*|\\.*)\n/gmu;
const BLANK_LINES = /\n{3,}/gu;
const TEXT = /'(?:[^']|'')*'/gu;
// Git and editors can change these, and then the migration's hash changes too.
const FRAGILE = /[\r\u2028\u2029\uFEFF]/u;
const NOT_PLAIN = /[^ -~]|\\/gu;
const HEX = 16;
const ESCAPE_LENGTH = 4;

function escaped(text: string): string {
  if (!FRAGILE.test(text)) {
    return text;
  }
  return `U&${text.replace(
    NOT_PLAIN,
    (character) =>
      `\\${character.charCodeAt(0).toString(HEX).toUpperCase().padStart(ESCAPE_LENGTH, "0")}`,
  )}`;
}

/** The SQL that makes a database's tables and rows, except the migration history. */
async function dumpDatabase({ name }: LocalDatabase): Promise<string> {
  const { stdout } = await createSubprocesses(DUMP_BUDGET).run(
    "docker",
    [
      ...["compose", "exec", "-T", "postgres", "pg_dump", "--username", "postgres"],
      ...["--no-owner", "--no-privileges", "--column-inserts", "--exclude-schema", "drizzle", name],
    ],
    { cwd: ROOT },
  );
  const sql = stdout.replace(DUMP_ONLY, "").replace(TEXT, escaped).replace(BLANK_LINES, "\n\n");
  return `${sql.trim()}\n`;
}

async function readSnapshots(names: readonly string[]): Promise<Record<string, unknown>> {
  const snapshots = await Promise.all(
    names.map(
      async (name): Promise<[string, unknown]> => [
        name,
        JSON.parse(await readFile(join(FOLDER, name, "snapshot.json"), "utf8")),
      ],
    ),
  );
  return Object.fromEntries(snapshots);
}

/** Replaces the migrations with one that makes the same database. */
async function squashMigrations(): Promise<CommandAnswer> {
  await checkSchema();
  const migrations = readMigrationFiles({ migrationsFolder: FOLDER });
  const names = migrations.map(({ name }) => name);
  if (names.length === 1) {
    return { text: "There is only one migration.", data: { replaced: 0 } };
  }
  const server = localDatabase("server", ROOT);
  const name = `${server.name}_squash`;
  const database = { ...server, name, url: new URL(`/${name}`, server.url).href };
  let sql: string;
  try {
    await resetDatabase(database);
    sql = await dumpDatabase(database);
  } finally {
    await dropDatabase(database);
  }
  const state = await reconstruct(await readSnapshots(names));
  const snapshot = {
    ...state,
    type: "base",
    id: randomUUID(),
    prevIds: [NO_PARENT],
    footprints: [],
  };

  const time = systemNow().toISOString().replace(TIME_SEPARATORS, "").slice(0, SECONDS_LENGTH);
  const baseline = `${time}_baseline`;
  await mkdir(join(FOLDER, baseline));
  await Promise.all([
    writeFile(join(FOLDER, baseline, "migration.sql"), sql),
    writeFile(join(FOLDER, baseline, "snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`),
    writeFile(join(FOLDER, baseline, REPLACED_FILE), `{ "digest": "${digestOf(migrations)}" }\n`),
  ]);
  await Promise.all(names.map((old) => rm(join(FOLDER, old), { recursive: true })));
  await checkSchema();
  return {
    text: `drizzle/${baseline} replaces ${names.length} migrations. A database that has all of them only records the change. One that lacks some must be reset, so release them before you merge this.`,
    data: { migration: baseline, replaced: names.length },
  };
}

export { squashMigrations };
