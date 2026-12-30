import { sql } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import {
  saveError as saveErrorRow,
  saveGroup,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { connectionsInUse } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { deleteTrackedRows } from "@/server/features/analytics/tracked-rows-writes.ts";
import { insertErrors } from "@/server/shared/analytics/error-writes.ts";
import { SLOTS } from "@/server/shared/analytics/write-slots.ts";
import { getDb, inTransaction, openPool } from "@/server/shared/db/client.ts";
import { errorGroups } from "@/server/shared/db/tables/tracked-errors.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";

const url = withOwnDatabase("tracking_load");
const AT = new Date("2026-06-02T10:00:00Z");

/** Keeps every save of an action waiting while the work runs. */
async function withSlowSaves(work: () => Promise<void>): Promise<void> {
  const pool = openPool(url);
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("lock table action_events in access exclusive mode");
    await work();
  } finally {
    await client.query("rollback");
    client.release();
    await pool.end();
  }
}

describe("slow tracking", () => {
  test("many slow saves leave connections for everyone else", async () => {
    const [ada] = await twoAccounts();
    await withSlowSaves(async () => {
      await Promise.all(
        Array.from({ length: 12 }, () =>
          recordAction("task.add", async (record) => {
            record.by(ada);
            return await Promise.resolve({ kind: "saved" });
          }),
        ),
      );
      await vi.waitFor(() => {
        expect(connectionsInUse()).toBe(SLOTS);
      });
      await getDb().execute(sql`select 1`);

      expect(connectionsInUse()).toBe(SLOTS);
    });
    await afterTasksDone();

    await expect(getDb().select({ id: actionEvents.id }).from(actionEvents)).resolves.toHaveLength(
      12,
    );
  });

  test("a refusal doesn't wait for the lookup of who asked", async () => {
    await twoUsers();
    spyOnErrorLog();
    const lookup = Promise.withResolvers<never>();
    const getSession = vi.spyOn(auth().api, "getSession").mockReturnValue(lookup.promise);

    await expect(markTaskPeriodAction(sentRequest({}))).resolves.toMatchObject({
      kind: "problem",
    });
    expect(getSession).toHaveBeenCalledTimes(1);

    lookup.reject(new Error("The lookup ended late"));
    await afterTasksDone();
  });
});

describe(deleteTrackedRows, () => {
  test("can run while errors of the same kinds are saved", async () => {
    const [ada] = await twoAccounts();
    const ids = [
      await saveGroup("First", AT.toISOString()),
      await saveGroup("Second", AT.toISOString()),
    ].toSorted((left, right) => (left < right ? -1 : 1));
    // Saves lock groups by fingerprint, and these sort against the IDs.
    const fingerprints = ["b", "a"];
    await Promise.all(
      ids.map((id, index) =>
        getDb()
          .update(errorGroups)
          .set({ fingerprint: fingerprints[index] })
          .where(sql`id = ${id}`),
      ),
    );
    function saveBoth(account?: UserId): Promise<void> {
      return inTransaction((tx) =>
        insertErrors(
          tx,
          ["a", "b"].map((fingerprint) => ({
            fingerprint,
            count: 1,
            report: {
              source: "server",
              at: AT,
              account,
              facts: { name: fingerprint, message: "It broke" },
            },
          })),
        ),
      );
    }
    // Errors from signed-out visitors keep both groups.
    await saveBoth();
    for (let round = 0; round < 30; round += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: Each round starts from saved rows.
      await Promise.all(ids.map((id) => saveErrorRow(id, ada, AT.toISOString())));
      await Promise.all([saveBoth(), deleteTrackedRows(ada)]);
    }

    await expect(getDb().select({ id: errorGroups.id }).from(errorGroups)).resolves.toHaveLength(2);
  });
});
