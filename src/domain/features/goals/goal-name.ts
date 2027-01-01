import { z } from "zod";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

const CONTROL_OR_LINE_BREAK = /[\p{Cc}\u2028\u2029]/u;

const GOAL_NAME = z
  .string()
  .trim()
  .min(1, { error: "missing" })
  .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), { error: "multiLine" })
  // zod's own max counts code points.
  .refine((name) => name.length <= GOAL_NAME_MAX, {
    error: "tooLong",
  })
  .brand<"GoalName">();

type GoalName = z.infer<typeof GOAL_NAME>;

export type { GoalName };
export { GOAL_NAME };
