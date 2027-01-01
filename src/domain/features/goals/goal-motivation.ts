import { z } from "zod";
import { MOTIVATION_MAX } from "@/shared/constants/goals.ts";

const MOTIVATION_DRAFT = z
  .string()
  .refine((value) => value.length <= MOTIVATION_MAX)
  .trim();

const MOTIVATION = MOTIVATION_DRAFT.min(1);

export { MOTIVATION, MOTIVATION_DRAFT };
