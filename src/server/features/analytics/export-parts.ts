import { type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PoolClient } from "pg";
import {
  EVERYONE_EXPORT_NOTES,
  EXPORT_ENDING,
  OWN_EXPORT_NOTES,
} from "@/constants/features/analytics/export-file.ts";
import {
  type ExportOwner,
  type ExportSection,
  exportSections,
} from "@/server/features/analytics/export-sections.ts";
import { type Database, getPool } from "@/server/shared/db/client.ts";
import { readStatement } from "@/server/shared/db/read-rows.ts";
import { toAppError } from "@/server/shared/errors/to-app-error.ts";

type Parts = AsyncGenerator<string, void, undefined>;
type Rows = readonly object[];

const PAGE_ROWS = 500;

// With the time limit in export-stream.ts, this ends within Vercel's 60
// seconds (vercel.json).
const STATEMENT_LIMIT_MS = 10_000;

const CURSOR = sql.identifier("export_rows");
const NEXT_PAGE: SQL = sql`fetch ${sql.raw(String(PAGE_ROWS))} from ${CURSOR}`;

function pagesOf(db: Database, { fields }: ExportSection): AsyncIterable<Rows> {
  return {
    [Symbol.asyncIterator]: (): AsyncIterator<Rows> => ({
      next: async (): Promise<IteratorResult<Rows>> => {
        const rows = await readStatement(db, fields, () => NEXT_PAGE);
        return rows.length === 0
          ? { done: true, value: undefined }
          : { done: false, value: rows };
      },
    }),
  };
}

async function* sectionParts(db: Database, section: ExportSection): Parts {
  await db.execute(sql`declare ${CURSOR} no scroll cursor for ${section.rows}`);
  yield `${JSON.stringify(section.name)}: [`;
  let separator = "\n";
  for await (const rows of pagesOf(db, section)) {
    yield separator + rows.map((row) => JSON.stringify(row)).join(",\n");
    separator = ",\n";
  }
  await db.execute(sql`close ${CURSOR}`);
  yield "\n],\n";
}

function headOf(owner: ExportOwner, now: Date): string {
  const head =
    owner === "everyone"
      ? { explanation: EVERYONE_EXPORT_NOTES, exportedAt: now }
      : { explanation: OWN_EXPORT_NOTES, exportedAt: now, accountId: owner };
  // The sections and the ending come before the last bracket.
  return `${JSON.stringify(head, undefined, 2).slice(0, -"\n}".length)},\n`;
}

function ignoreLostConnection(): void {
  // The pool doesn't listen while someone holds a connection, and an error
  // that nobody listens for stops the server. The next query reports the lost
  // connection.
}

async function giveBack(client: PoolClient): Promise<void> {
  try {
    await client.query("rollback");
    client.off("error", ignoreLostConnection);
    client.release();
  } catch {
    client.release(true);
  }
}

// One snapshot keeps the file consistent while people use the site.
async function* readParts(owner: ExportOwner, now: Date): Parts {
  const client = await getPool().connect();
  client.on("error", ignoreLostConnection);
  try {
    const db: Database = drizzle({ client });
    await client.query("begin isolation level repeatable read read only");
    await client.query(`set local statement_timeout = ${STATEMENT_LIMIT_MS}`);
    yield headOf(owner, now);
    for (const section of exportSections(owner)) {
      yield* sectionParts(db, section);
    }
    yield EXPORT_ENDING;
  } finally {
    await giveBack(client);
  }
}

async function* exportParts(owner: ExportOwner, now: Date): Parts {
  try {
    yield* readParts(owner, now);
  } catch (error) {
    throw toAppError(error, "exportAnalytics");
  }
}

export type { Parts };
export { exportParts, PAGE_ROWS };
