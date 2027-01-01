import type { GoalChoice } from "@/domain/features/goals/goal-review.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { hasRoomForGoals } from "@/server/features/goals/goal-limit.ts";
import { setGoalStatus, updateLockedGoal } from "@/server/features/goals/goal-writes.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";

/** Saves every choice from the review page, or none of them. */
function reviewGoals(
  user: UserId,
  choices: readonly GoalChoice[],
): Promise<WriteResult<"missing" | "limited">> {
  const ids = choices.map(({ goalId }) => goalId);
  return saveChange(
    { name: "reviewGoals", user, changed: { accounts: [user], goals: ids } },
    async (tx): Promise<WriteResult<"missing" | "limited">> => {
      const fighters = await lockGoals(tx, user, ids, { strength: "no key update" });
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      const active = choices.filter(({ status }) => status === "active");
      if (!(await hasRoomForGoals(tx, user, ids, active.length))) {
        return { kind: "limited" };
      }
      await saveEndedFights(tx, fighters);
      await Array.fromAsync(choices, async ({ goalId, status, motivation }) => {
        if (motivation !== "") {
          await updateLockedGoal(tx, user, goalId, { motivation });
        }
        await setGoalStatus(tx, user, goalId, status);
      });
      return { kind: "saved" };
    },
  );
}

export { reviewGoals };
