import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { readGoalPage } from "@/server/features/goals/goal-page-reads.ts";

async function historyOf(user: UserId, goalId: GoalId): Promise<GoalHistory> {
  const page = await readGoalPage(user, goalId, { section: "history", citing: false });
  requireTestCondition(page?.section.kind === "history", "The goal has no history");
  return page.section.history;
}

export { historyOf };
