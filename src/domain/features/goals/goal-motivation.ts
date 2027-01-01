import { z } from "zod";
import { MOTIVATION_MAX } from "@/shared/constants/goals.ts";

const MOTIVATION = z
  .string()
  .refine((value) => value.length <= MOTIVATION_MAX)
  .trim()
  .min(1);

export { MOTIVATION };
