import { WORDS_PER_PARAGRAPH } from "@/shared/constants/essays.ts";

function paragraphGoal(wordGoal: number): number {
  return Math.ceil(wordGoal / WORDS_PER_PARAGRAPH);
}

export { paragraphGoal };
