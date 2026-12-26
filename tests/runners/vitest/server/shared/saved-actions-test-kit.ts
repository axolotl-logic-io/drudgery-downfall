import { and, eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type {
  ActionName,
  ActionOutcome,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";
import { afterTasksDone } from "./after-test-kit.ts";
import { failStatements } from "./statement-test-kit.ts";

// Every change except the ones that save the action itself.
const CHANGE =
  /^(?![\s\S]*(?:action_events|usage_totals))\s*(?:with|insert|update|delete)\b/iu;
// Tests write this as a name or in other text. No row may hold it.
const MARKED = "Marked Zebra";

type SavedRow = typeof actionEvents.$inferSelect;
type SavedAction = Pick<
  SavedRow,
  "action" | "outcome" | "reason" | "grimoireId" | "passageId"
>;

function savedAction(
  action: ActionName,
  outcome: ActionOutcome,
  reason: ActionReason | null = null,
  place: Partial<Pick<SavedAction, "grimoireId" | "passageId">> = {},
): SavedAction {
  return {
    action,
    outcome,
    reason,
    grimoireId: null,
    passageId: null,
    ...place,
  };
}

// The account's actions since the last call. Reading them removes them.
async function takeSavedActions({ id }: User): Promise<SavedAction[]> {
  await afterTasksDone();
  const rows = await getDb()
    .delete(actionEvents)
    .where(eq(actionEvents.userId, id))
    .returning();
  const text = JSON.stringify(rows);
  if (text.includes(MARKED) || text.includes("@")) {
    throw new Error("A saved action holds text that a person wrote");
  }
  return rows.map(({ action, outcome, reason, grimoireId, passageId }) => ({
    action,
    outcome,
    reason,
    grimoireId,
    passageId,
  }));
}

// Test files run side by side, so a count can also grow from another file.
async function signedOutCount(
  action: ActionName,
  outcome: ActionOutcome,
): Promise<number> {
  await afterTasksDone();
  const rows = await getDb()
    .select({ count: usageTotals.count })
    .from(usageTotals)
    .where(
      and(
        eq(usageTotals.kind, "signed-out"),
        eq(usageTotals.period, "month"),
        eq(usageTotals.name, action),
        eq(usageTotals.outcome, outcome),
      ),
    );
  return rows.reduce((sum, { count }) => sum + count, 0);
}

async function whileChangesFail(work: () => Promise<unknown>): Promise<void> {
  const failing = failStatements(CHANGE);
  try {
    await work();
    await afterTasksDone();
  } finally {
    failing.mockRestore();
  }
}

export {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
};
