import { WORDS_PER_PARAGRAPH } from "@/constants/features/essays/essays.ts";

function paragraphGoal(wordGoal: number): number {
  return Math.ceil(wordGoal / WORDS_PER_PARAGRAPH);
}

export { paragraphGoal };
