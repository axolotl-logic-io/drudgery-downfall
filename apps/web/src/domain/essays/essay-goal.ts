import { z } from "zod";
import { MAX_ESSAY_WORD_GOAL } from "@/shared/constants/essays.ts";

const DECIMAL_NUMBER = /^(?:[0-9]*\.)?[0-9]+(?:[eE][+-]?[0-9]+)?$/u;

const ESSAY_WORD_GOAL = z
  .string()
  .trim()
  .pipe(
    z.union([
      z.literal("").transform((): null => null),
      z
        .string()
        .regex(DECIMAL_NUMBER)
        .transform(Number)
        .pipe(z.number().int().min(1).max(MAX_ESSAY_WORD_GOAL)),
    ]),
  );

export { ESSAY_WORD_GOAL };
