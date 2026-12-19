import { z } from "zod";

const MAX_ESSAY_WORD_GOAL = 2_147_483_647;
const WORDS_PER_PARAGRAPH = 150;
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

function paragraphGoal(wordGoal: number): number {
  return Math.ceil(wordGoal / WORDS_PER_PARAGRAPH);
}

export {
  ESSAY_WORD_GOAL,
  MAX_ESSAY_WORD_GOAL,
  paragraphGoal,
  WORDS_PER_PARAGRAPH,
};
