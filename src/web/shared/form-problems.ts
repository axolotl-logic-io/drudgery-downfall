import type { FormState } from "@/domain/shared/form-state.ts";

/** What is wrong with one field, to show beside it. */
function fieldProblemOf(state: FormState): string | undefined {
  return state.kind === "problem" && state.field !== undefined ? state.text : undefined;
}

/** What is wrong with the form as a whole. */
function formProblemOf(state: FormState): string | undefined {
  return state.kind === "problem" && state.field === undefined ? state.text : undefined;
}

export { fieldProblemOf, formProblemOf };
