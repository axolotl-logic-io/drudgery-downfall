import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  saveAction,
  savedTotals,
  saveError,
  saveGroup,
  saveSpeed,
  saveView,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { keepUsageTotals } from "@/server/features/analytics/usage-totals-schedule.ts";
import { getDb, inTransaction } from "@/server/shared/db/client.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

withOwnDatabase("usage_totals");

const ADDED = "action task.add saved";
const ACTIVE = "active-accounts all all";

async function runAt(time: string): Promise<Record<string, readonly number[]>> {
  if ((await keepUsageTotals(new Date(time))) !== "done") {
    throw new Error("The run failed");
  }
  return await savedTotals();
}

async function rowTimes(
  table: typeof actionEvents | typeof errorEvents | typeof pageSpeeds,
): Promise<string[]> {
  const rows = await getDb().select({ at: table.at }).from(table);
  return rows.map(({ at }) => at.toISOString()).toSorted();
}

describe(keepUsageTotals, () => {
  test("splits days at midnight UTC and leaves out the unfinished day", async () => {
    const [ada, ben] = await twoAccounts();
    await saveAction(ada, "2026-03-03T00:00:00.000Z", { count: 3 });
    await saveAction(ada, "2026-03-03T23:59:59.999Z", { count: 2 });
    await saveView(ben, "2026-03-03T12:00:00Z", { route: "/timer" });
    await saveAction(ben, "2026-03-04T00:00:00.000Z");
    await saveAction(ben, "2026-03-05T00:00:00.000Z");

    await expect(runAt("2026-03-05T00:30:00Z")).resolves.toStrictEqual({
      [`day 2026-03-03 ${ADDED}`]: [5, 1],
      "day 2026-03-03 page /timer all": [1, 1],
      [`day 2026-03-03 ${ACTIVE}`]: [2, 2],
      [`day 2026-03-04 ${ADDED}`]: [1, 1],
      [`day 2026-03-04 ${ACTIVE}`]: [1, 1],
    });
  });

  test("counts an account once in a week and a month, from Monday and the first", async () => {
    const [ada, ben] = await twoAccounts();
    // 2026-06-01 is a Monday.
    await saveAction(ada, "2026-05-31T23:59:59Z");
    await saveAction(ada, "2026-06-01T00:00:00Z");
    await saveAction(ada, "2026-06-03T12:00:00Z");
    await saveAction(ben, "2026-06-07T23:59:59Z");
    await saveAction(ada, "2026-06-30T23:59:59Z");
    const totals = await runAt("2026-07-01T00:30:00Z");

    expect(totals).toMatchObject({
      [`week 2026-05-25 ${ADDED}`]: [1, 1],
      [`week 2026-06-01 ${ADDED}`]: [3, 2],
      [`week 2026-06-01 ${ACTIVE}`]: [2, 2],
      [`week 2026-06-08 ${ACTIVE}`]: [0, 0],
      [`month 2026-05-01 ${ADDED}`]: [1, 1],
      [`month 2026-06-01 ${ADDED}`]: [4, 2],
      [`month 2026-06-01 ${ACTIVE}`]: [2, 2],
    });
    expect(totals).not.toHaveProperty([`week 2026-06-29 ${ACTIVE}`]);
  });

  test("counts errors apart from use, with those from signed-out visitors", async () => {
    const [ada] = await twoAccounts();
    const group = await saveGroup("TypeError", "2026-03-03T10:00:00Z");
    await saveError(group, ada, "2026-03-03T10:00:00Z", 4);
    await saveError(group, null, "2026-03-03T11:00:00Z");

    await expect(runAt("2026-03-04T00:30:00Z")).resolves.toStrictEqual({
      "day 2026-03-03 error TypeError all": [5, 1],
      [`day 2026-03-03 ${ACTIVE}`]: [0, 0],
    });
  });

  test("fills missed days, marks empty ones, and never counts a day again", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, "2026-03-03T10:00:00Z");
    await runAt("2026-03-04T00:30:00Z");
    await saveAction(ada, "2026-03-06T10:00:00Z");
    // This row came after its day was counted.
    await saveAction(ada, "2026-03-03T11:00:00Z");
    const totals = await runAt("2026-03-07T00:30:00Z");

    expect(totals).toStrictEqual({
      [`day 2026-03-03 ${ADDED}`]: [1, 1],
      [`day 2026-03-03 ${ACTIVE}`]: [1, 1],
      [`day 2026-03-04 ${ACTIVE}`]: [0, 0],
      [`day 2026-03-05 ${ACTIVE}`]: [0, 0],
      [`day 2026-03-06 ${ADDED}`]: [1, 1],
      [`day 2026-03-06 ${ACTIVE}`]: [1, 1],
    });
    await expect(runAt("2026-03-07T09:00:00Z")).resolves.toStrictEqual(totals);
  });

  test("gives the same totals when two runs start at once", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, "2026-03-03T10:00:00Z", { count: 7 });
    const now = new Date("2026-03-04T00:30:00Z");

    await expect(
      Promise.all([
        keepUsageTotals(now),
        keepUsageTotals(now),
        keepUsageTotals(now),
      ]),
    ).resolves.toStrictEqual(["done", "done", "done"]);
    await expect(savedTotals()).resolves.toStrictEqual({
      [`day 2026-03-03 ${ADDED}`]: [7, 1],
      [`day 2026-03-03 ${ACTIVE}`]: [1, 1],
    });
  });

  test("does nothing, without waiting, while another run holds the lock", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, "2025-03-03T10:00:00Z");
    await inTransaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('usage-totals'))`,
      );

      await expect(runAt("2026-03-04T00:30:00Z")).resolves.toStrictEqual({});
    });

    await expect(rowTimes(actionEvents)).resolves.toHaveLength(1);
  });

  test("does nothing when nobody has ever used the site", async () => {
    await expect(runAt("2026-03-04T00:30:00Z")).resolves.toStrictEqual({});
  });

  test("leaves signed-out counts alone, and doesn't take one for a counted day", async () => {
    const [ada] = await twoAccounts();
    await getDb().insert(usageTotals).values({
      period: "day",
      startsOn: "2026-03-03",
      kind: "signed-out",
      name: "account.request-sign-in-link",
      outcome: "saved",
      count: 9,
      accounts: 0,
    });
    await saveAction(ada, "2026-03-03T10:00:00Z");

    await expect(runAt("2026-03-04T00:30:00Z")).resolves.toStrictEqual({
      "day 2026-03-03 signed-out account.request-sign-in-link saved": [9, 0],
      [`day 2026-03-03 ${ADDED}`]: [1, 1],
      [`day 2026-03-03 ${ACTIVE}`]: [1, 1],
    });
  });

  test("keeps the totals of a deleted account", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, "2026-03-03T10:00:00Z");
    const totals = await runAt("2026-03-04T00:30:00Z");
    await getDb().delete(users).where(eq(users.id, ada));

    await expect(rowTimes(actionEvents)).resolves.toStrictEqual([]);
    await expect(runAt("2026-03-04T01:00:00Z")).resolves.toStrictEqual(totals);
  });

  test("counts a month in full after 100 missed days, then deletes its old rows", async () => {
    const [ada, ben] = await twoAccounts();
    await saveAction(ada, "2026-03-01T00:00:00Z");
    await saveView(ben, "2026-03-31T10:00:00Z");
    const totals = await runAt("2026-06-20T00:30:00Z");

    expect(totals).toMatchObject({
      [`month 2026-03-01 ${ACTIVE}`]: [2, 2],
    });
    await expect(rowTimes(actionEvents)).resolves.toStrictEqual([]);
    await expect(getDb().select().from(pageViews)).resolves.toHaveLength(1);
    await expect(runAt("2026-06-21T00:30:00Z")).resolves.toMatchObject(totals);
  });

  test("deletes only whole days more than 90 days old, with their empty groups", async () => {
    const [ada] = await twoAccounts();
    const [last, first] = [
      "2026-03-02T23:59:59.999Z",
      "2026-03-03T00:00:00.000Z",
    ];
    const gone = await saveGroup("Gone", last);
    const kept = await saveGroup("Kept", first);
    const today = await saveGroup("Today", "2026-06-01T00:10:00Z");
    await saveError(gone, ada, last);
    await saveError(kept, ada, last);
    await saveAction(ada, last);
    await saveSpeed(ada, last);
    await saveAction(ada, first);
    await saveSpeed(ada, first);
    await saveError(kept, null, first);
    // 2026-03-03 is 90 days before 2026-06-01.
    await runAt("2026-06-01T00:30:00Z");

    await expect(rowTimes(actionEvents)).resolves.toStrictEqual([first]);
    await expect(rowTimes(pageSpeeds)).resolves.toStrictEqual([first]);
    await expect(rowTimes(errorEvents)).resolves.toStrictEqual([first]);

    const groups = await getDb()
      .select({ id: errorGroups.id })
      .from(errorGroups);

    expect(new Set(groups.map(({ id }) => id))).toStrictEqual(
      new Set([kept, today]),
    );
  });

  test("deletes more rows than one batch holds", async () => {
    const [ada] = await twoAccounts();
    await getDb().execute(sql`
      insert into page_speeds (at, page_load_id, user_id, route, device, metric, value)
      select '2026-01-01T00:00:00Z', gen_random_uuid(), ${ada}, '/', 'phone', 'LCP', 1
      from generate_series(1, 10001)
    `);
    await runAt("2026-06-01T00:30:00Z");

    await expect(rowTimes(pageSpeeds)).resolves.toStrictEqual([]);
  });

  test("deletes nothing when counting fails, and does the work next time", async () => {
    const [ada] = await twoAccounts();
    const log = spyOnErrorLog();
    const at = "2026-01-01T10:00:00.000Z";
    // The sum is too large for its column.
    await saveAction(ada, at, { count: 2_000_000_000 });
    await saveAction(ada, at, { count: 2_000_000_000 });
    const now = new Date("2026-06-01T00:30:00Z");

    await expect(keepUsageTotals(now)).resolves.toBe("failed");
    expect(log).toHaveBeenCalledTimes(1);
    await expect(savedTotals()).resolves.toStrictEqual({});
    await expect(rowTimes(actionEvents)).resolves.toStrictEqual([at, at]);

    await getDb().update(actionEvents).set({ count: 1 });
    await expect(runAt("2026-06-02T00:30:00Z")).resolves.toMatchObject({
      [`month 2026-01-01 ${ADDED}`]: [2, 1],
    });
    await expect(rowTimes(actionEvents)).resolves.toStrictEqual([]);
  });
});
