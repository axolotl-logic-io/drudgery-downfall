import { z } from "zod";

const USER_ID = z.guid().toLowerCase().brand<"UserId">();
const GOAL_ID = z.guid().toLowerCase().brand<"GoalId">();

type UserId = z.infer<typeof USER_ID>;

type GoalId = z.infer<typeof GOAL_ID>;

export type { GoalId, UserId };
export { GOAL_ID, USER_ID };
