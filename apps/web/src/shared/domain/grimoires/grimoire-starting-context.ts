import { z } from "zod";

const STARTING_CONTEXT_MAX_LENGTH = 2000;

// Count UTF-16 code units before trimming, as the Why field does.
const STARTING_CONTEXT = z
  .string()
  .refine((value) => value.length <= STARTING_CONTEXT_MAX_LENGTH)
  .trim()
  .default("");

export { STARTING_CONTEXT, STARTING_CONTEXT_MAX_LENGTH };
