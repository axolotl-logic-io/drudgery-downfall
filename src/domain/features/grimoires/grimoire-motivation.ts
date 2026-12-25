import { z } from "zod";
import { MOTIVATION_MAX } from "@/constants/features/grimoires/grimoires.ts";

// Count UTF-16 code units before trimming, as the Why field does.
const MOTIVATION = z
  .string()
  .refine((value) => value.length <= MOTIVATION_MAX)
  .trim()
  .default("");

export { MOTIVATION };
