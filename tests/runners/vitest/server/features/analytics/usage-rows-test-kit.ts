import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { closeDb, getDb } from "@/server/shared/db/client.ts";
import { errorEvents, errorGroups } from "@/server/shared/db/tables/tracked-errors.ts";
import { actionEvents, pageSpeeds, pageViews } from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";

// The totals cover every row in the database, so these tests can't share one
// with tests that save rows of their own.
function withOwnDatabase(suffix: string): string {
  const database = scratchDatabase(suffix);

  beforeAll(async () => {
    await closeDb();
    await dropDatabase(database);
    await resetDatabase(database);
    vi.stubEnv("DATABASE_URL", database.url);
  });

  afterEach(async () => {
    await getDb().delete(actionEvents);
    await getDb().delete(pageViews);
    await getDb().delete(pageSpeeds);
    await getDb().delete(errorGroups);
    await getDb().delete(usageTotals);
  });

  afterAll(async () => {
    await closeDb();
    await dropDatabase(database);
  });

  return database.url;
}

async function twoAccounts(): Promise<readonly [UserId, UserId]> {
  const [first, second] = await Promise.all([testUser(), testUser()]);
  return [first.id, second.id];
}

async function saveAction(
  userId: UserId,
  at: string,
  more: Partial<typeof actionEvents.$inferInsert> = {},
): Promise<void> {
  const time = new Date(at);
  await getDb()
    .insert(actionEvents)
    .values({
      userId,
      at: time,
      lastAt: time,
      source: "server",
      action: "task.add",
      outcome: "saved",
      ...more,
    });
}

async function saveView(
  userId: UserId,
  at: string,
  more: Partial<typeof pageViews.$inferInsert> = {},
): Promise<void> {
  await getDb()
    .insert(pageViews)
    .values({
      userId,
      at: new Date(at),
      pageLoadId: crypto.randomUUID(),
      route: "/",
      device: "phone",
      ...more,
    });
}

async function saveSpeed(
  userId: UserId,
  at: string,
  more: Partial<typeof pageSpeeds.$inferInsert> = {},
): Promise<void> {
  await getDb()
    .insert(pageSpeeds)
    .values({
      userId,
      at: new Date(at),
      pageLoadId: crypto.randomUUID(),
      route: "/",
      device: "phone",
      metric: "LCP",
      value: 1000,
      ...more,
    });
}

async function saveGroup(name: string, seen: string): Promise<string> {
  const id = crypto.randomUUID();
  await getDb()
    .insert(errorGroups)
    .values({
      id,
      fingerprint: id,
      source: "server",
      name,
      message: "It broke",
      firstSeenAt: new Date(seen),
      lastSeenAt: new Date(seen),
    });
  return id;
}

async function saveError(
  groupId: string,
  userId: UserId | null,
  at: string,
  count = 1,
): Promise<void> {
  await getDb()
    .insert(errorEvents)
    .values({ groupId, userId, at: new Date(at), count });
}

// Each total as "period date kind name outcome": [count, accounts].
async function savedTotals(): Promise<Record<string, readonly number[]>> {
  const rows = await getDb().select().from(usageTotals);
  return Object.fromEntries(
    rows.map((row) => [
      [row.period, row.startsOn, row.kind, row.name, row.outcome].join(" "),
      [row.count, row.accounts],
    ]),
  );
}

export {
  saveAction,
  savedTotals,
  saveError,
  saveGroup,
  saveSpeed,
  saveView,
  twoAccounts,
  withOwnDatabase,
};
