import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { RESTING_DAYS } from "@/shared/constants/goals.ts";
import { MS_PER_DAY, MS_PER_SECOND } from "@/shared/constants/time.ts";

interface Activity {
  readonly status: GoalStatus;
  readonly lastActive: Date;
}

function isResting({ status, lastActive }: Activity, now: Date): boolean {
  return status === "active" && now.getTime() - lastActive.getTime() >= RESTING_DAYS * MS_PER_DAY;
}

function secondsToRest({ status, lastActive }: Activity, now: Date): number | undefined {
  const left = lastActive.getTime() + RESTING_DAYS * MS_PER_DAY - now.getTime();
  if (status !== "active" || left <= 0) {
    return undefined;
  }
  return Math.ceil(left / MS_PER_SECOND);
}

export { isResting, secondsToRest };
