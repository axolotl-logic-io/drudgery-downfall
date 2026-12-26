import { eq } from "drizzle-orm";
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
import {
  countTrackedRows,
  deleteTrackedRows,
} from "@/server/features/analytics/tracked-rows-writes.ts";
import { keepUsageTotals } from "@/server/features/analytics/usage-totals-schedule.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { errorGroups } from "@/server/shared/db/tables/tracked-errors.ts";
import { users } from "@/server/shared/db/tables/users.ts";

withOwnDatabase("tracked_rows");

const AT = "2026-06-02T10:00:00Z";
const NONE = { actions: 0, pageViews: 0, pageSpeeds: 0, errors: 0 };

describe(deleteTrackedRows, () => {
  test("deletes only one account's rows, and keeps the account and the totals", async () => {
    const [ada, ben] = await twoAccounts();
    const own = await saveGroup("Own", AT);
    const shared = await saveGroup("Shared", AT);
    await saveAction(ada, AT);
    await saveAction(ada, AT);
    await saveView(ada, AT);
    await saveSpeed(ada, AT);
    await saveError(own, ada, AT);
    await saveError(shared, ada, AT);
    await saveError(shared, ben, AT);
    await saveAction(ben, AT);
    await keepUsageTotals(new Date("2026-06-03T00:30:00Z"));
    const totals = await savedTotals();

    await expect(countTrackedRows(ada)).resolves.toStrictEqual({
      actions: 2,
      pageViews: 1,
      pageSpeeds: 1,
      errors: 2,
    });

    await deleteTrackedRows(ada);

    await expect(countTrackedRows(ada)).resolves.toStrictEqual(NONE);
    await expect(countTrackedRows(ben)).resolves.toStrictEqual({
      ...NONE,
      actions: 1,
      errors: 1,
    });
    await expect(
      getDb().select({ id: errorGroups.id }).from(errorGroups),
    ).resolves.toStrictEqual([{ id: shared }]);
    await expect(
      getDb().select({ id: users.id }).from(users).where(eq(users.id, ada)),
    ).resolves.toStrictEqual([{ id: ada }]);
    await expect(savedTotals()).resolves.toStrictEqual(totals);
  });
});
