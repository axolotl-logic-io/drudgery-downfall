import { z } from "zod";
import { GOAL_STATUSES, type STORED_GOAL_STATUSES } from "@/shared/constants/goals.ts";

const GOAL_STATUS = z.enum(GOAL_STATUSES);

type GoalStatus = z.infer<typeof GOAL_STATUS>;
type StoredGoalStatus = (typeof STORED_GOAL_STATUSES)[number];

export type { GoalStatus, StoredGoalStatus };
export { GOAL_STATUS };
