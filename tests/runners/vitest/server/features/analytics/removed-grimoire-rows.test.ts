import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveAction } from "@/server/features/analytics/action-event-writes.ts";
import { saveUsageLater } from "@/server/features/analytics/usage-report-writes.ts";
import { serverErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import { saveError } from "@/server/shared/analytics/save-error.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { errorEvents } from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { namedError, newErrorName } from "./saved-errors-test-kit.ts";

type Save = (user: UserId, grimoireId: GrimoireId) => Promise<void>;

const SAVES: readonly {
  readonly row: string;
  readonly table: typeof actionEvents | typeof errorEvents | typeof pageViews;
  readonly save: Save;
}[] = [
  {
    row: "an action",
    table: actionEvents,
    save: (user, grimoireId): Promise<void> =>
      saveAction({
        user,
        action: "grimoire.rename",
        at: new Date(),
        place: { grimoireId },
        outcome: "saved",
        durationMs: 1,
        isCombined: false,
      }),
  },
  {
    row: "a page view",
    table: pageViews,
    save: async (user, grimoireId): Promise<void> => {
      saveUsageLater(
        { user, device: "phone", now: new Date() },
        {
          pageLoadId: crypto.randomUUID(),
          entries: [
            {
              msAgo: 0,
              item: {
                kind: "view",
                route: "/grimoires/[grimoireId]",
                grimoireId,
              },
            },
          ],
        },
      );
      await afterTasksDone();
    },
  },
  {
    row: "an error",
    table: errorEvents,
    save: (account, grimoireId): Promise<void> =>
      saveError({
        source: "browser",
        at: new Date(),
        account,
        grimoireId,
        facts: serverErrorFacts(namedError(newErrorName())),
      }),
  },
];

describe("a row for a grimoire that is removed during the save", () => {
  test.for(SAVES)(
    "keeps $row, without the grimoire",
    async ({ table, save }) => {
      const { her, herData } = await twoUsers();
      const { id } = await herData.grimoire("Workshop");
      await writeWhileHeld(
        async (tx, startWrites) => {
          await tx.delete(grimoires).where(eq(grimoires.id, id));
          await startWrites();
        },
        () => save(her.id, id),
      );
      const rows = await getDb()
        .select({ grimoireId: table.grimoireId })
        .from(table)
        .where(eq(table.userId, her.id));

      expect(rows).toStrictEqual([{ grimoireId: null }]);
    },
  );
});

describe("a row for an account that is removed during the save", () => {
  test.for(SAVES)(
    "leaves out $row, and logs no error",
    async ({ table, save }) => {
      const log = vi.spyOn(console, "error");
      const { her, herData } = await twoUsers();
      const { id } = await herData.grimoire("Workshop");
      await writeWhileHeld(
        async (tx, startWrites) => {
          await tx.delete(users).where(eq(users.id, her.id));
          await startWrites();
        },
        () => save(her.id, id),
      );

      expect(log).not.toHaveBeenCalled();
      await expect(
        getDb().$count(table, eq(table.userId, her.id)),
      ).resolves.toBe(0);
    },
  );
});
