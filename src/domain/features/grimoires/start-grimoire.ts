import type { ActionProblem } from "@/domain/shared/action-result.ts";

// Why a grimoire didn't start, and the field of the New grimoire form that the
// reason is about, if it is about one. A started grimoire has no answer,
// because the action opens it.
interface StartGrimoireProblem extends ActionProblem {
  readonly text: string;
  readonly field?: "name" | "motivation";
}

export type { StartGrimoireProblem };
