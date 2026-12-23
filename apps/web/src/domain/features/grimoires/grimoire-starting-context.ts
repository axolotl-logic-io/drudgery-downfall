import { z } from "zod";
import { STARTING_CONTEXT_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";

// Count UTF-16 code units before trimming, as the Why field does.
const STARTING_CONTEXT = z
  .string()
  .refine((value) => value.length <= STARTING_CONTEXT_MAX_LENGTH)
  .trim()
  .default("");

export { STARTING_CONTEXT };
