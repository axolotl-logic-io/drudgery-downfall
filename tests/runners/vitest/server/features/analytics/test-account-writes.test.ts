import { describe, expect, test } from "vitest";
import {
  saveAction,
  savedTotals,
  saveError,
  saveGroup,
  saveView,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { setTestAccount } from "@/server/features/analytics/test-account-writes.ts";
import { deleteTrackedRows } from "@/server/features/analytics/tracked-rows-writes.ts";
import { keepUsageTotals } from "@/server/features/analytics/usage-totals-schedule.ts";

withOwnDatabase("usage_test_accounts");

const ADDED = "action task.add saved";
const ACTIVE = "active-accounts all all";
const COUNTED_AT = new Date("2026-06-10T00:30:00Z");
const LATER = new Date("2026-06-10T09:00:00Z");

describe(setTestAccount, () => {
  test("takes an account out of the totals, and puts it back the same", async () => {
    const [ada, ben] = await twoAccounts();
    const group = await saveGroup("TypeError", "2026-06-02T10:00:00Z");
    await saveAction(ada, "2026-06-02T10:00:00Z", { count: 3 });
    await saveAction(ada, "2026-06-03T10:00:00Z");
    await saveAction(ben, "2026-06-02T11:00:00Z");
    await saveView(ada, "2026-06-02T10:00:00Z", { route: "/timer" });
    await saveError(group, ada, "2026-06-02T10:00:00Z");
    await saveError(group, null, "2026-06-02T10:00:00Z");
    await keepUsageTotals(COUNTED_AT);
    const before = await savedTotals();

    await expect(setTestAccount(ada, true, LATER)).resolves.toBe("changed");
    const marked = await savedTotals();

    expect(marked).toMatchObject({
      [`day 2026-06-02 ${ADDED}`]: [1, 1],
      [`day 2026-06-02 ${ACTIVE}`]: [1, 1],
      "day 2026-06-02 error TypeError all": [1, 0],
      [`day 2026-06-03 ${ACTIVE}`]: [0, 0],
      [`week 2026-06-01 ${ADDED}`]: [1, 1],
      [`week 2026-06-01 ${ACTIVE}`]: [1, 1],
    });
    expect(marked).not.toHaveProperty([`day 2026-06-03 ${ADDED}`]);
    expect(marked).not.toHaveProperty(["day 2026-06-02 page /timer all"]);

    await expect(setTestAccount(ada, true, LATER)).resolves.toBe("unchanged");
    await expect(savedTotals()).resolves.toStrictEqual(marked);
    await expect(setTestAccount(ada, false, LATER)).resolves.toBe("changed");
    await expect(savedTotals()).resolves.toStrictEqual(before);
  });

  test("gives the same totals when the account was marked before the count", async () => {
    const [ada, ben] = await twoAccounts();
    await saveAction(ada, "2026-06-02T10:00:00Z", { count: 3 });
    await saveAction(ben, "2026-06-02T11:00:00Z");
    await setTestAccount(ada, true, COUNTED_AT);
    await keepUsageTotals(COUNTED_AT);

    await expect(savedTotals()).resolves.toMatchObject({
      [`day 2026-06-02 ${ADDED}`]: [1, 1],
    });

    await setTestAccount(ada, false, LATER);

    await expect(savedTotals()).resolves.toMatchObject({
      [`day 2026-06-02 ${ADDED}`]: [4, 2],
      [`week 2026-06-01 ${ACTIVE}`]: [2, 2],
    });
  });

  test("leaves periods that began before the kept rows as they were", async () => {
    const [ada] = await twoAccounts();
    // 2026-03-12 is 90 days before 2026-06-10.
    await saveAction(ada, "2026-03-11T10:00:00Z");
    await saveAction(ada, "2026-03-12T10:00:00Z");
    await keepUsageTotals(COUNTED_AT);
    await setTestAccount(ada, true, LATER);

    await expect(savedTotals()).resolves.toMatchObject({
      [`day 2026-03-11 ${ACTIVE}`]: [1, 1],
      [`day 2026-03-12 ${ACTIVE}`]: [0, 0],
      [`week 2026-03-09 ${ACTIVE}`]: [1, 1],
      [`month 2026-03-01 ${ACTIVE}`]: [1, 1],
    });
  });

  test("keeps the totals of rows that another account had deleted", async () => {
    const [ada, ben] = await twoAccounts();
    await saveAction(ada, "2026-06-02T10:00:00Z");
    await saveAction(ben, "2026-06-02T10:00:00Z");
    await keepUsageTotals(COUNTED_AT);
    await deleteTrackedRows(ben);
    await setTestAccount(ada, true, LATER);

    await expect(savedTotals()).resolves.toMatchObject({
      [`day 2026-06-02 ${ADDED}`]: [1, 1],
    });
  });
});
