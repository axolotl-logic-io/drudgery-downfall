import { type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PoolClient } from "pg";
import type { UserId } from "@/domain/shared/ids.ts";
import { type Database, getPool } from "@/server/shared/db/client.ts";
import { type Fields, readStatement } from "@/server/shared/db/read-rows.ts";
import { toAppError } from "@/server/shared/errors/to-app-error.ts";
import { EXPORT_ENDING } from "@/shared/constants/export-file.ts";

type Parts = AsyncGenerator<string, void, undefined>;
type Rows = readonly object[];

type ExportOwner = UserId | "everyone";

interface ExportSection {
  readonly name: string;
  readonly fields: Fields;
  readonly rows: SQL;
}

interface ExportContent {
  /** Names the export in the error log. */
  readonly operation: string;
  readonly owner: ExportOwner;
  /** Explains the file to the person who reads it. */
  readonly notes: object;
  readonly sections: readonly ExportSection[];
  readonly now: Date;
}

const PAGE_ROWS = 500;

// With the time limit in export-stream.ts, this ends within Vercel's 60
// seconds (vercel.json).
const STATEMENT_LIMIT_MS = 10_000;

const CURSOR = sql.identifier("export_rows");
// react-doctor-disable-next-line react-doctor/raw-sql-injection-risk -- FETCH takes no parameters, and the count is the constant above
const NEXT_PAGE: SQL = sql`fetch ${sql.raw(String(PAGE_ROWS))} from ${CURSOR}`;

function pagesOf(db: Database, { fields }: ExportSection): AsyncIterable<Rows> {
  return {
    [Symbol.asyncIterator]: (): AsyncIterator<Rows> => ({
      next: async (): Promise<IteratorResult<Rows>> => {
        const rows = await readStatement(db, fields, () => NEXT_PAGE);
        return rows.length === 0 ? { done: true, value: undefined } : { done: false, value: rows };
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

function headOf({ owner, notes, now }: ExportContent): string {
  const head = {
    explanation: notes,
    exportedAt: now,
    ...(owner === "everyone" ? {} : { accountId: owner }),
  };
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
async function* readParts(content: ExportContent): Parts {
  const client = await getPool().connect();
  client.on("error", ignoreLostConnection);
  try {
    const db: Database = drizzle({ client });
    await client.query("begin isolation level repeatable read read only");
    await client.query(`set local statement_timeout = ${STATEMENT_LIMIT_MS}`);
    yield headOf(content);
    for (const section of content.sections) {
      yield* sectionParts(db, section);
    }
    yield EXPORT_ENDING;
  } finally {
    await giveBack(client);
  }
}

async function* exportParts(content: ExportContent): Parts {
  try {
    yield* readParts(content);
  } catch (error) {
    throw toAppError(error, content.operation);
  }
}

export type { ExportContent, ExportOwner, ExportSection, Parts };
export { exportParts, PAGE_ROWS };
