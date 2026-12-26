import { eq } from "drizzle-orm";
import { z } from "zod";
import { requestWithSession } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { GET } from "@/app/api/analytics/export/route.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb, getPool } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const EXPORT_URL = "https://example.test/api/analytics/export";

const ROWS = z.array(z.record(z.string(), z.unknown()));
const EXPORT_FILE = z.looseObject({
  explanation: z.looseObject({ fields: z.record(z.string(), z.string()) }),
  exportedAt: z.string(),
  accountId: z.string().optional(),
  actions: ROWS,
  pageViews: ROWS,
  pageSpeeds: ROWS,
  errors: ROWS,
  totals: ROWS.optional(),
  complete: z.literal(true),
});

type ExportFile = z.infer<typeof EXPORT_FILE>;

function askForExport(
  query = "",
  headers: Record<string, string> = { "sec-fetch-site": "same-origin" },
): Promise<Response> {
  return GET(requestWithSession(`${EXPORT_URL}${query}`, { headers }));
}

async function readExport(query = ""): Promise<ExportFile> {
  const response = await askForExport(query);
  return EXPORT_FILE.parse(await response.json());
}

function bodyOf(response: Response): ReadableStream<Uint8Array> {
  if (response.body === null) {
    throw new Error("The response has no body");
  }
  return response.body;
}

async function readRest(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  keep: (text: string) => void,
): Promise<void> {
  const { done, value } = await reader.read();
  if (!done) {
    keep(Buffer.from(value).toString("utf8"));
    await readRest(reader, keep);
  }
}

async function makeAdmin(user: UserId, isAdmin = true): Promise<void> {
  await getDb().update(users).set({ isAdmin }).where(eq(users.id, user));
}

function connectionsInUse(): number {
  const pool = getPool();
  return pool.totalCount - pool.idleCount;
}

export {
  askForExport,
  bodyOf,
  connectionsInUse,
  EXPORT_FILE,
  type ExportFile,
  makeAdmin,
  readExport,
  readRest,
};
