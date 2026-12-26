import { afterEach, describe, expect, test } from "vitest";
import {
  askForExport,
  connectionsInUse,
  makeAdmin,
  readExport,
} from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import {
  deleteErrorGroups,
  saveAnalyticsRows,
  saveError,
  saveErrorGroup,
} from "#tests/runners/vitest/server/shared/analytics-rows-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { EXPORTS_AT_ONCE } from "@/server/features/analytics/export-slots.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";

const EVERYONE = "?users=all";

async function exportStatus(): Promise<number> {
  const { status, body } = await askForExport();
  await body?.cancel();
  return status;
}

describe("who can export analytics", () => {
  afterEach(deleteErrorGroups);

  test("someone signed out is refused", async () => {
    await testUser();

    const response = await askForExport();

    expect(response.status).toBe(401);
    expect(response.body).toBeNull();
  });

  test.for([
    {},
    { "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "same-site" },
    { "sec-fetch-site": "none" },
  ])(
    "a request that another site or an address bar starts is refused and not counted: %j",
    async (headers) => {
      await twoUsers();
      const refused = await Promise.all(
        Array.from({ length: 6 }, () => askForExport("", headers)),
      );

      expect(refused.map(({ status }) => status)).toStrictEqual(
        Array.from({ length: 6 }, () => 403),
      );

      const response = await askForExport();

      expect(response.status).toBe(200);

      await response.body?.cancel();
    },
  );

  test("sends a file to save, which nothing keeps a copy of", async () => {
    await twoUsers();

    const response = await askForExport();
    await response.body?.cancel();

    expect(Object.fromEntries(response.headers)).toMatchObject({
      "cache-control": "private, no-store",
      "content-disposition":
        'attachment; filename="drudgery-downfall-analytics-2026-06-10.json"',
      "content-type": "application/json",
    });
  });

  test("the sixth export in an hour is refused, and another account's isn't", async () => {
    const { other } = await twoUsers();
    const statuses: number[] = [];
    for (let asked = 0; asked < 6; asked += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: An account can run only one export at a time.
      statuses.push(await exportStatus());
    }

    expect(statuses).toStrictEqual([200, 200, 200, 200, 200, 429]);

    await signIn(other);
    const response = await askForExport();
    await response.body?.cancel();

    expect(response.status).toBe(200);
  });

  test("a second export has to wait for the first, and isn't counted", async () => {
    await twoUsers();
    const first = await askForExport();
    const during = await Promise.all(
      Array.from({ length: 6 }, () => exportStatus()),
    );

    expect(during).toStrictEqual(Array.from({ length: 6 }, () => 503));

    await first.body?.cancel();

    await expect(exportStatus()).resolves.toBe(200);
  });

  test("only so many accounts can export at once", async () => {
    const running: Response[] = [];
    for (let account = 0; account < EXPORTS_AT_ONCE; account += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: Each request needs its own account's session.
      await signIn(await testUser());
      running.push(await askForExport());
    }
    await signIn(await testUser());

    expect(running.map(({ status }) => status)).toStrictEqual(
      running.map(() => 200),
    );
    await expect(exportStatus()).resolves.toBe(503);

    await Promise.all(running.map(({ body }) => body?.cancel()));

    await expect(exportStatus()).resolves.toBe(200);
  });

  test("someone who isn't an admin is refused everyone's records, with nothing more", async () => {
    await twoUsers();

    const response = await askForExport(EVERYONE);

    expect(response.status).toBe(404);
    await expect(response.text()).resolves.toBe("");
    expect(connectionsInUse()).toBe(0);
  });

  test("someone who stops being an admin is refused at once", async () => {
    const { her } = await twoUsers();
    await makeAdmin(her.id);
    const allowed = await askForExport(EVERYONE);
    await allowed.body?.cancel();
    await makeAdmin(her.id, false);

    const refused = await askForExport(EVERYONE);

    expect([allowed.status, refused.status]).toStrictEqual([200, 404]);
  });

  test("an admin gets every account's records, signed-out errors, and totals, without names or addresses", async () => {
    const { her, other } = await twoUsers();
    await makeAdmin(her.id);
    const group = await saveErrorGroup();
    await saveAnalyticsRows(her.id, group);
    await saveAnalyticsRows(other.id, group);
    await saveError(group, undefined);
    const total = {
      period: "day",
      startsOn: "2026-06-09",
      kind: "action",
      name: `task.${crypto.randomUUID()}`,
      outcome: "saved",
      count: 2,
      accounts: 1,
    };
    await getDb().insert(usageTotals).values(total);

    const file = await readExport(EVERYONE);

    const accounts = [her.id, other.id];
    for (const name of ["actions", "pageViews", "pageSpeeds"] as const) {
      expect(file[name].map(({ userId }) => userId)).toStrictEqual(
        expect.arrayContaining(accounts),
      );
    }

    expect(
      file.errors
        .filter(({ groupId }) => groupId === group)
        .map(({ userId }) => userId),
    ).toHaveLength(3);
    expect(file.errors).toContainEqual(
      expect.objectContaining({
        groupId: group,
        userId: null,
        isTestAccount: null,
        groupFirstSeenAt: "2026-04-01T08:00:00.000Z",
      }),
    );
    expect(file.totals).toContainEqual(expect.objectContaining(total));
    expect(file.accountId).toBeUndefined();

    const text = JSON.stringify(file);

    expect(text).not.toContain(her.email);
    expect(text).not.toContain(other.email);
    expect(text).not.toContain("fingerprint-");
    expect(Object.keys(file.explanation.fields)).toStrictEqual(
      expect.arrayContaining(
        [
          file.actions,
          file.pageViews,
          file.pageSpeeds,
          file.errors,
          file.totals,
        ].flatMap((rows) => Object.keys(rows?.[0] ?? {})),
      ),
    );
  });

  test("an admin's own export still holds only their own records", async () => {
    const { her, other } = await twoUsers();
    await makeAdmin(her.id);
    await saveAnalyticsRows(other.id, await saveErrorGroup());

    const file = await readExport();

    expect(file.actions).toStrictEqual([]);
    expect(file.totals).toBeUndefined();
  });
});
