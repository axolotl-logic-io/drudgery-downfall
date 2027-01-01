import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { msUntilInactive } from "@/rules/shared/inactivity.ts";
import { RESTING_DAYS } from "@/shared/constants/goals.ts";
import { MS_PER_SECOND } from "@/shared/constants/time.ts";

interface Activity {
  readonly status: GoalStatus;
  readonly lastActive: Date;
}

function isResting({ status, lastActive }: Activity, now: Date): boolean {
  return status === "active" && msUntilInactive(lastActive, now, RESTING_DAYS) === 0;
}

function secondsToRest(activity: Activity, now: Date): number | undefined {
  const left = msUntilInactive(activity.lastActive, now, RESTING_DAYS);
  if (activity.status !== "active" || left === 0) {
    return undefined;
  }
  return Math.ceil(left / MS_PER_SECOND);
}

export { isResting, secondsToRest };
