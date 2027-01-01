import type { GoalSummary } from "@/domain/features/home/goal-summary.ts";
import type { HomeItems } from "@/domain/features/home/home-items.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";

function goalSummaries({ goals, tasks, parts, records }: HomeItems): readonly GoalSummary[] {
  const goalOf = new Map([...tasks, ...parts].map(({ id, goalId }) => [id, goalId]));
  return goals.map(({ id, name, motivation }) => ({
    id,
    name,
    motivation,
    activeDays: new Set(
      records
        .filter((record) => goalOf.get(record.id) === id)
        .flatMap(({ ages }) => ages.filter((age) => age < DAYS_PER_WEEK)),
    ).size,
  }));
}

export { goalSummaries };
