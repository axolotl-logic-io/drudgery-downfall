import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";

async function listPendingGoals(user: UserId): Promise<readonly PendingGoal[]> {
  return (await readGoalsPage(user)).pending;
}

async function listGoals(user: UserId): Promise<Goal[]> {
  const { goals } = await readGoalsPage(user);
  return goals.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export { listGoals, listPendingGoals };
