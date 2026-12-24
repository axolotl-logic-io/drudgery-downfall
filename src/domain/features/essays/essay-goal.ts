import { z } from "zod";
import { ESSAY_WORD_GOAL_MAX } from "@/constants/features/essays/essays.ts";

const DECIMAL_NUMBER = /^(?:[0-9]*\.)?[0-9]+(?:e[+-]?[0-9]+)?$/iu;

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
        .pipe(z.number().int().min(1).max(ESSAY_WORD_GOAL_MAX)),
    ]),
  );

export { ESSAY_WORD_GOAL };
