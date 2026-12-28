import { describe, expect, test } from "vitest";
import {
  saveAction,
  saveError,
  saveGroup,
  saveSpeed,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { makeAdmin } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { readHealthReport } from "@/server/features/analytics/health-report-reads.ts";
import { setTestAccount } from "@/server/features/analytics/test-account-writes.ts";

withOwnDatabase("health_report");

const NOW = new Date("2026-06-10T12:00:00Z");
const OPTIONS = {
  from: new Date("2026-06-03T00:00:00Z"),
  shouldIncludeTests: false,
  shouldIncludeAdmins: true,
  now: NOW,
};
const DURING = "2026-06-09T12:00:00Z";
const BEFORE = "2026-06-02T23:59:59.999Z";

describe(readHealthReport, () => {
  test("shows signed-in and signed-out errors apart, with new ones first", async () => {
    const [ada, ben] = await twoAccounts();
    const old = await saveGroup("OldError", BEFORE);
    const fresh = await saveGroup("FreshError", DURING);
    await saveError(old, ada, BEFORE, 50);
    await saveError(old, ada, DURING, 5);
    await saveError(old, ben, DURING);
    await saveError(fresh, ada, DURING);
    await saveError(fresh, null, DURING, 2);

    const { signedInErrors, signedOutErrors } = await readHealthReport(OPTIONS);

    expect(signedInErrors).toMatchObject([
      { name: "FreshError", count: 1, accounts: 1, isNew: true },
      {
        name: "OldError",
        count: 6,
        accounts: 2,
        isNew: false,
        firstSeen: "2026-06-02",
      },
    ]);
    expect(signedOutErrors).toMatchObject([
      { name: "FreshError", count: 2, accounts: 0 },
    ]);
  });

  test("counts every error once, with those that the lists leave out", async () => {
    const [ada] = await twoAccounts();
    const old = await saveGroup("OldError", BEFORE);
    await saveError(old, ada, DURING);
    await Promise.all(
      Array.from({ length: 22 }, async (_, index) => {
        const group = await saveGroup(`FreshError${index}`, DURING);
        await saveError(group, ada, DURING);
        await saveError(group, null, DURING);
      }),
    );

    const report = await readHealthReport(OPTIONS);

    expect(report.signedInErrors).toHaveLength(20);
    expect(report.errorTotals).toStrictEqual({ all: 23, new: 22 });
  });

  test("counts failed actions by reason", async () => {
    const [ada, ben] = await twoAccounts();
    const failed = { outcome: "failed", reason: "unreachable" };
    await saveAction(ada, DURING, { ...failed, count: 2 });
    await saveAction(ben, DURING, failed);
    await saveAction(ben, DURING, { outcome: "failed" });
    await saveAction(ben, BEFORE, failed);
    await saveAction(ben, DURING, { outcome: "refused", reason: "limit" });

    const { failedActions } = await readHealthReport(OPTIONS);

    expect(failedActions).toStrictEqual([
      { action: "task.add", reason: "unreachable", count: 3, accounts: 2 },
      { action: "task.add", reason: null, count: 1, accounts: 1 },
    ]);
  });

  test("shows a page when a quarter of its loads are over the limit", async () => {
    const [ada] = await twoAccounts();
    await Promise.all([
      ...[1000, 2000, 3000, 4000, 9000].map((value: number) =>
        saveSpeed(ada, DURING, { route: "/slow", value }),
      ),
      ...[1000, 1000, 1000, 2500, 9000].map((value: number) =>
        saveSpeed(ada, DURING, { route: "/good", value }),
      ),
      saveSpeed(ada, DURING, { metric: "CLS", value: 0.3 }),
    ]);

    const { slowPages } = await readHealthReport(OPTIONS);

    expect(slowPages).toStrictEqual([
      { route: "/", metric: "CLS", value: 0.3, limit: 0.1, loads: 1 },
      { route: "/slow", metric: "LCP", value: 4000, limit: 2500, loads: 5 },
    ]);
  });

  test("leaves test accounts out unless asked", async () => {
    const [ada] = await twoAccounts();
    const group = await saveGroup("TypeError", DURING);
    await saveError(group, ada, DURING);
    await saveAction(ada, DURING, { outcome: "failed" });
    await saveSpeed(ada, DURING, { value: 9000 });
    await setTestAccount(ada, true, NOW);

    await expect(readHealthReport(OPTIONS)).resolves.toStrictEqual({
      since: "2026-06-03",
      errorTotals: { all: 0, new: 0 },
      signedInErrors: [],
      signedOutErrors: [],
      failedActions: [],
      slowPages: [],
    });
    await expect(
      readHealthReport({ ...OPTIONS, shouldIncludeTests: true }),
    ).resolves.toMatchObject({
      signedInErrors: [{ count: 1 }],
      failedActions: [{ count: 1 }],
      slowPages: [{ value: 9000 }],
    });
  });

  test("leaves admins out when asked, and keeps signed-out errors", async () => {
    const [ada, ben] = await twoAccounts();
    const group = await saveGroup("TypeError", DURING);
    await saveError(group, ada, DURING, 5);
    await saveError(group, ben, DURING);
    await saveError(group, null, DURING, 2);
    await saveAction(ada, DURING, { outcome: "failed" });
    await saveSpeed(ada, DURING, { value: 9000 });
    await makeAdmin(ada);

    await expect(readHealthReport(OPTIONS)).resolves.toMatchObject({
      signedInErrors: [{ count: 6 }],
      failedActions: [{ count: 1 }],
      slowPages: [{ value: 9000 }],
    });
    await expect(
      readHealthReport({ ...OPTIONS, shouldIncludeAdmins: false }),
    ).resolves.toMatchObject({
      signedInErrors: [{ count: 1, accounts: 1 }],
      signedOutErrors: [{ count: 2 }],
      failedActions: [],
      slowPages: [],
    });
  });
});
