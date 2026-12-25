import type { ActionProblem } from "@/domain/shared/action-result.ts";

interface StartGrimoireProblem extends ActionProblem {
  readonly text: string;
  readonly field?: "name" | "motivation";
}

export type { StartGrimoireProblem };
