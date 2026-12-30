import { and, asc, eq, sum } from "drizzle-orm";
import { vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import type { ActionName, ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";

type ActionRow = typeof actionEvents.$inferSelect;

/** Goes in every text that a test types, so a saved copy is easy to find. */
const MARK = "Zanzibarite";

interface Expected {
  readonly action: ActionName;
  readonly outcome: "saved" | "refused" | "failed";
  readonly reason: ActionReason | null;
}

function saved(action: ActionName): Expected {
  return { action, outcome: "saved", reason: null };
}

function refused(action: ActionName, reason: ActionReason): Expected {
  return { action, outcome: "refused", reason };
}

function failed(action: ActionName): Expected {
  return { action, outcome: "failed", reason: "database-unreachable" };
}

async function actionRows(user: UserId): Promise<ActionRow[]> {
  await afterTasksDone();
  const rows = await getDb()
    .select()
    .from(actionEvents)
    .where(eq(actionEvents.userId, user))
    .orderBy(asc(actionEvents.at));
  requireTestCondition(
    !JSON.stringify(rows).includes(MARK),
    "A saved row holds text that someone typed",
  );
  return rows;
}

/**
 * Waits until the clock moves. An action refused before it reads the database
 * can start in the same millisecond as the next one, and rows sort by time.
 */
async function nextMoment(): Promise<void> {
  const now = Date.now();
  await vi.waitUntil(() => Date.now() > now, { interval: 1 });
}

async function settled(act: () => unknown): Promise<void> {
  try {
    await act();
  } catch (error) {
    requireTestCondition(
      error instanceof Error && error.message === "NEXT_REDIRECT",
      `Expected a result or a redirect, not ${String(error)}`,
    );
  }
}

/** Runs one action and answers with the only row that it saved. */
async function rowOf(user: UserId, act: () => unknown): Promise<ActionRow> {
  await settled(act);
  const [row, ...others] = await actionRows(user);
  requireTestCondition(
    row !== undefined && others.length === 0,
    `Expected one row, not ${others.length + (row === undefined ? 0 : 1)}`,
  );
  return row;
}

/** Waits for rows still being saved, so that the failure meets the action. */
async function failNextWrite(method: "transaction" | "insert" = "transaction"): Promise<void> {
  await afterTasksDone();
  spyOnErrorLog();
  vi.spyOn(getDb(), method).mockImplementationOnce(() => {
    throw Object.assign(new Error("connect ECONNREFUSED"), {
      code: "ECONNREFUSED",
    });
  });
}

async function signedOutCount(action: ActionName): Promise<number> {
  await afterTasksDone();
  const [total] = await getDb()
    .select({ count: sum(usageTotals.count).mapWith(Number) })
    .from(usageTotals)
    .where(and(eq(usageTotals.kind, "signed-out"), eq(usageTotals.name, action)));
  return total?.count ?? 0;
}

export type { ActionRow, Expected };
export {
  actionRows,
  failed,
  failNextWrite,
  MARK,
  nextMoment,
  refused,
  rowOf,
  saved,
  settled,
  signedOutCount,
};
