import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { describe, expect, test, vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { AppError } from "@/util/shared/app-error.ts";

const SAVED = { kind: "saved" } as const;
const PROBLEM = { kind: "problem" } as const;

async function rowsOf(
  user: UserId,
): Promise<(typeof actionEvents.$inferSelect)[]> {
  await afterTasksDone();
  return await getDb()
    .select()
    .from(actionEvents)
    .where(eq(actionEvents.userId, user));
}

async function signedOutCounts(): Promise<Record<string, number>> {
  await afterTasksDone();
  const rows = await getDb()
    .select()
    .from(usageTotals)
    .where(
      and(
        eq(usageTotals.kind, "signed-out"),
        eq(usageTotals.name, "zotero.bury-reference"),
      ),
    );
  return Object.fromEntries(rows.map(({ period, count }) => [period, count]));
}

describe(recordAction, () => {
  test("saves a row for an action that worked", async () => {
    const { id } = await testUser();
    const result = await recordAction("task.add", async (record) => {
      record.by(id);
      return await Promise.resolve(SAVED);
    });

    expect(result).toBe(SAVED);

    const [row, ...others] = await rowsOf(id);

    expect(others).toStrictEqual([]);
    expect(row).toMatchObject({
      action: "task.add",
      outcome: "saved",
      reason: null,
      count: 1,
      source: "server",
      combineKey: null,
      playerHealth: 100,
      monster: null,
    });
    expect(row?.durationMs).toBeGreaterThanOrEqual(0);
  });

  test("saves the reason for a refusal, and says when there is none", async () => {
    const { id } = await testUser();
    await recordAction("task.move", async (record) => {
      record.by(id);
      record.refused("missing");
      return await Promise.resolve(PROBLEM);
    });
    await recordAction("task.move", async (record) => {
      record.by(id);
      return await Promise.resolve(PROBLEM);
    });
    const rows = await rowsOf(id);

    expect(rows.map(({ outcome }) => outcome)).toStrictEqual([
      "refused",
      "refused",
    ]);
    expect(new Set(rows.map(({ reason }) => reason))).toStrictEqual(
      new Set(["missing", "unspecified"]),
    );
  });

  test("saves a failure and throws the same error again", async () => {
    const { id } = await testUser();
    const error = new AppError("database-unreachable");

    await expect(
      recordAction("task.add", async (record) => {
        record.by(id);
        return await Promise.reject<typeof SAVED>(error);
      }),
    ).rejects.toBe(error);
    await expect(rowsOf(id)).resolves.toMatchObject([
      { outcome: "failed", reason: "database-unreachable" },
    ]);
  });

  test("keeps a result that was set before a redirect", async () => {
    const { id } = await testUser();

    await expect(
      recordAction("account.sign-in", async (record) => {
        record.by(id);
        record.saved();
        await Promise.resolve();
        return redirect("/");
      }),
    ).rejects.toThrow("NEXT_REDIRECT");
    await expect(rowsOf(id)).resolves.toMatchObject([
      { action: "account.sign-in", outcome: "saved", reason: null },
    ]);
  });

  test("only counts an action from someone who isn't signed in", async () => {
    const before = await signedOutCounts();

    await expect(
      recordAction("zotero.bury-reference", async () => {
        await Promise.resolve();
        return redirect("/login");
      }),
    ).rejects.toThrow("NEXT_REDIRECT");

    const after = await signedOutCounts();

    for (const period of ["day", "week", "month"]) {
      expect(after[period]).toBe((before[period] ?? 0) + 1);
    }
  });

  test("saves nothing when the account turned analytics off", async () => {
    const { id } = await testUser();
    await getDb()
      .update(users)
      .set({ isAnalyticsOn: false })
      .where(eq(users.id, id));
    await recordAction("task.add", async (record) => {
      record.by(id);
      return await Promise.resolve(SAVED);
    });

    await expect(rowsOf(id)).resolves.toStrictEqual([]);
  });

  test("leaves out a grimoire that the account can't open", async () => {
    const { her, herData, other } = await twoUsers();
    const { id: grimoireId } = await herData.grimoire();
    for (const { id } of [her, other]) {
      // biome-ignore lint/performance/noAwaitInLoops: The rows must stay apart.
      await recordAction("grimoire.rename", async (record) => {
        record.by(id);
        record.at({ grimoireId });
        return await Promise.resolve(SAVED);
      });
    }

    await expect(rowsOf(her.id)).resolves.toMatchObject([{ grimoireId }]);
    await expect(rowsOf(other.id)).resolves.toMatchObject([
      { grimoireId: null },
    ]);
  });

  test("adds repeats of a combined action to one row", async () => {
    const { id } = await testUser();
    for (const result of [SAVED, SAVED, PROBLEM]) {
      // biome-ignore lint/performance/noAwaitInLoops: Each repeat follows the last.
      await recordAction("essay.save-paragraph", async (record) => {
        record.by(id);
        record.combine();
        return await Promise.resolve(result);
      });
      await afterTasksDone();
    }
    const rows = await rowsOf(id);

    expect(
      Object.fromEntries(rows.map(({ outcome, count }) => [outcome, count])),
    ).toStrictEqual({ saved: 2, refused: 1 });
  });

  test("saves the fight as the action left it", async () => {
    const { her, herData } = await twoUsers();
    await herData.grimoire();
    const fightId = await seedFight(her, GNOME.id, daysFromNow(0));
    await recordAction("task.check-off", async (record) => {
      record.by(her.id);
      return await Promise.resolve(SAVED);
    });

    await expect(rowsOf(her.id)).resolves.toMatchObject([
      {
        fightId,
        monster: GNOME.id,
        monsterHealth: GNOME.hitPoints,
        fightState: "fighting",
        fightEndedAt: null,
      },
    ]);
  });

  test("returns the result when the row can't be saved", async () => {
    const { id } = await testUser();
    const print = vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(getDb(), "transaction").mockRejectedValue(new Error("down"));
    const result = await recordAction("task.add", async (record) => {
      record.by(id);
      return await Promise.resolve(SAVED);
    });
    await afterTasksDone();

    expect(result).toBe(SAVED);
    expect(print).toHaveBeenCalledWith(
      "[tracking-error] unsaved in saveAction",
      expect.any(String),
    );
  });
});
