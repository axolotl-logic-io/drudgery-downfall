import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalEntry } from "@/domain/features/goals/goal-entry.ts";
import type { GoalPin } from "@/domain/features/goals/goal-pin.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readGoalIndex } from "@/server/features/goals/goal-index-reads.ts";

async function readGoalEntries(user: UserId): Promise<readonly GoalEntry[]> {
  return (await readGoalIndex(user)).entries;
}

async function readGoalPins(user: UserId): Promise<readonly GoalPin[]> {
  return (await readGoalIndex(user)).pinned.map(({ pin }) => pin);
}

async function listPendingGoals(user: UserId): Promise<readonly PendingGoal[]> {
  return (await readGoalIndex(user)).pending;
}

async function listGoals(user: UserId): Promise<Goal[]> {
  const entries = await readGoalEntries(user);
  return entries
    .map(({ goal }) => goal)
    .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export { listGoals, listPendingGoals, readGoalEntries, readGoalPins };
