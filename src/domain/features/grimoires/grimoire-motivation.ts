import { z } from "zod";
import { MOTIVATION_MAX } from "@/shared/constants/grimoires.ts";

const MOTIVATION = z
  .string()
  .refine((value) => value.length <= MOTIVATION_MAX)
  .trim()
  .default("");

export { MOTIVATION };
