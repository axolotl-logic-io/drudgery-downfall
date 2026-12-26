import { eq, inArray } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { setAnalyticsAction } from "@/actions/features/analytics/analytics-setting-action.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readAnalyticsSettings } from "@/server/features/analytics/analytics-settings-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const USER_CHANGES = /^update "users"/u;

async function choicesOf(...ids: readonly UserId[]): Promise<boolean[]> {
  const rows = await getDb()
    .select({ id: users.id, isOn: users.isAnalyticsOn })
    .from(users)
    .where(inArray(users.id, [...ids]));
  return ids.map((id) => rows.find((row) => row.id === id)?.isOn === true);
}

describe(setAnalyticsAction, () => {
  test("saves the signed-in person's choice, no one else's, and records no action", async () => {
    const { her, other } = await twoUsers();

    await expect(setAnalyticsAction(false)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(choicesOf(her.id, other.id)).resolves.toStrictEqual([
      false,
      true,
    ]);

    await setAnalyticsAction(true);
    await afterTasksDone();

    await expect(choicesOf(her.id)).resolves.toStrictEqual([true]);
    await expect(
      getDb()
        .select()
        .from(actionEvents)
        .where(eq(actionEvents.userId, her.id)),
    ).resolves.toStrictEqual([]);
  });

  test("changes nothing when the browser sends something else", async () => {
    const { her } = await twoUsers();

    await expect(
      Reflect.apply(setAnalyticsAction, undefined, ["false"]),
    ).resolves.toStrictEqual({ kind: "problem" });
    await expect(choicesOf(her.id)).resolves.toStrictEqual([true]);
  });

  test("answers with a problem when the choice can't be saved", async () => {
    const { her } = await twoUsers();
    spyOnErrorLog();
    const failing = failStatements(USER_CHANGES);

    await expect(setAnalyticsAction(false)).resolves.toStrictEqual({
      kind: "problem",
    });

    failing.mockRestore();

    await expect(choicesOf(her.id)).resolves.toStrictEqual([true]);
  });
});

describe(readAnalyticsSettings, () => {
  test("a new account has analytics on and isn't an admin", async () => {
    const { id } = await testUser();

    await expect(readAnalyticsSettings(id)).resolves.toStrictEqual({
      isAnalyticsOn: true,
      isAdmin: false,
    });
  });
});
