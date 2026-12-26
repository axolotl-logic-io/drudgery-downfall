import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import {
  namedError,
  newErrorName,
  savedErrors,
} from "#tests/runners/vitest/server/features/analytics/saved-errors-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { serverErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import {
  type CountedReport,
  type ErrorReport,
  insertErrors,
} from "@/server/shared/analytics/error-writes.ts";
import { saveError } from "@/server/shared/analytics/save-error.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { errorGroups } from "@/server/shared/db/tables/tracked-errors.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Each day has a limit on new groups, and all the tests share one database.
function newDay(): Date {
  return new Date(Math.floor(Math.random() * 15_000) * MS_PER_DAY + 1000);
}

const BREADCRUMBS: ErrorReport["breadcrumbs"] = [
  { kind: "page", at: "2026-11-03T12:00:00Z", route: "/grimoires" },
];

function report(name: string, more: Partial<ErrorReport> = {}): ErrorReport {
  return {
    source: "browser",
    at: newDay(),
    facts: serverErrorFacts(namedError(name)),
    ...more,
  };
}

function counted(name: string, more?: Partial<ErrorReport>): CountedReport {
  return {
    fingerprint: hexSha256(name),
    report: report(name, more),
    count: 1,
  };
}

function insert(...reports: readonly CountedReport[]): Promise<void> {
  return getDb().transaction((tx) => insertErrors(tx, reports));
}

describe(saveError, () => {
  test("puts the same problem in one group, and others in their own", async () => {
    const name = newErrorName();
    const { id: account } = await testUser();
    await saveError(report(name, { account }));
    await saveError(report(name));
    await saveError(report(name, { route: "/settings" }));
    await saveError(report(name, { operation: "savePassage" }));
    const rows = await savedErrors(name);

    expect(rows).toHaveLength(4);
    expect(new Set(rows.map(({ group }) => group.id)).size).toBe(3);
  });

  test("raises a count for repeats that wait together", async () => {
    const name = newErrorName();
    await Promise.all([
      saveError(report(name)),
      saveError(report(name)),
      saveError(report(name)),
    ]);
    const rows = await savedErrors(name);

    expect(rows.map(({ event }) => event.count)).toStrictEqual([3]);
  });

  test("keeps only so many different errors waiting", async () => {
    const name = newErrorName();
    const print = spyOnErrorLog();
    const transaction = vi.spyOn(getDb(), "transaction");
    await Promise.all(
      Array.from({ length: 60 }, (_, index) =>
        saveError(report(name, { operation: `operation${index}` })),
      ),
    );

    expect(transaction).toHaveBeenCalledTimes(1);
    await expect(savedErrors(name)).resolves.toHaveLength(50);
    expect(print.mock.calls).toStrictEqual([
      [
        "[tracking-error] dropped in saveError",
        expect.stringContaining("10 were dropped"),
      ],
    ]);
  });

  test("saves a server error during a flood of browser errors", async () => {
    const [flood, name] = [newErrorName(), newErrorName()];
    spyOnErrorLog();
    await Promise.all([
      ...Array.from({ length: 60 }, (_, index) =>
        saveError(report(flood, { operation: `operation${index}` })),
      ),
      saveError(report(name, { source: "server" })),
    ]);

    await expect(savedErrors(name)).resolves.toHaveLength(1);
  });

  test("only prints when the save fails, and saves the next error", async () => {
    const name = newErrorName();
    const print = vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(new Error("down"));

    await expect(saveError(report(name))).resolves.toBeUndefined();
    await expect(savedErrors(name)).resolves.toStrictEqual([]);
    expect(print.mock.calls).toStrictEqual([
      ["[tracking-error] unsaved in saveError", expect.any(String)],
    ]);

    await saveError(report(name));

    await expect(savedErrors(name)).resolves.toHaveLength(1);
  });
});

describe(insertErrors, () => {
  test("makes one group when two saves are the first at once", async () => {
    const name = newErrorName();
    await Promise.all(Array.from({ length: 5 }, () => insert(counted(name))));
    const rows = await savedErrors(name);

    expect(rows).toHaveLength(5);
    expect(new Set(rows.map(({ group }) => group.id)).size).toBe(1);
  });

  test("raises the last row's count after twenty rows in a day", async () => {
    const name = newErrorName();
    const at = newDay();
    await insert(...Array.from({ length: 23 }, () => counted(name, { at })));
    await insert(counted(name, { at: new Date(at.getTime() + MS_PER_DAY) }));
    const counts = (await savedErrors(name)).map(({ event }) => event.count);

    expect(counts).toHaveLength(21);
    expect(
      counts.toSorted((left, right) => right - left).slice(0, 2),
    ).toStrictEqual([4, 1]);
  });

  test("refuses new groups past the day's limit, but not known ones", async () => {
    const at = newDay();
    const known = newErrorName();
    const refused = newErrorName();
    await insert(counted(known, { at }));
    await insert(
      ...Array.from({ length: 199 }, () => counted(newErrorName(), { at })),
    );
    await insert(counted(known, { at }), counted(refused, { at }));

    await expect(savedErrors(known)).resolves.toHaveLength(2);
    await expect(savedErrors(refused)).resolves.toStrictEqual([]);
  });

  test("leaves out breadcrumbs when the account turned analytics off", async () => {
    const name = newErrorName();
    const [on, off] = [await testUser(), await testUser()];
    await getDb()
      .update(users)
      .set({ isAnalyticsOn: false })
      .where(eq(users.id, off.id));
    await insert(
      ...[on.id, off.id, undefined].map((account) =>
        counted(name, { account, breadcrumbs: BREADCRUMBS }),
      ),
    );
    const saved = new Map(
      (await savedErrors(name)).map(({ event }) => [
        event.userId,
        event.breadcrumbs,
      ]),
    );

    expect(saved).toStrictEqual(
      new Map<UserId | null, unknown>([
        [on.id, BREADCRUMBS],
        [off.id, null],
        [null, BREADCRUMBS],
      ]),
    );
  });

  test("keeps only a grimoire that the account can open", async () => {
    const name = newErrorName();
    const { her, herData, other } = await twoUsers();
    const { id: grimoireId } = await herData.grimoire();
    await insert(
      ...[her.id, other.id, undefined].map((account) =>
        counted(name, { account, grimoireId }),
      ),
    );
    const saved = new Map(
      (await savedErrors(name)).map(({ event }) => [
        event.userId,
        event.grimoireId,
      ]),
    );

    expect(saved.get(her.id)).toBe(grimoireId);
    expect(saved.get(other.id)).toBeNull();
    expect(saved.get(null)).toBeNull();
  });

  test("keeps the ID of the page load only with an account", async () => {
    const name = newErrorName();
    const { id } = await testUser();
    const pageLoadId = crypto.randomUUID();
    await insert(
      counted(name, { account: id, pageLoadId }),
      counted(name, { pageLoadId }),
    );
    const saved = new Map(
      (await savedErrors(name)).map(({ event }) => [
        event.userId,
        event.pageLoadId,
      ]),
    );

    expect(saved).toStrictEqual(
      new Map<UserId | null, string | null>([
        [id, pageLoadId],
        [null, null],
      ]),
    );
  });

  test("saves nothing for an account that is gone", async () => {
    const name = newErrorName();
    const { id } = await testUser();
    await getDb().delete(users).where(eq(users.id, id));
    await insert(counted(name, { account: id }));

    await expect(
      getDb().select().from(errorGroups).where(eq(errorGroups.name, name)),
    ).resolves.toStrictEqual([]);
  });
});
