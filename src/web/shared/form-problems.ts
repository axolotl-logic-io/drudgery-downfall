import type { FormState } from "@/domain/shared/form-state.ts";

interface FormProblems {
  /** Belongs beside the field to fix. */
  readonly fieldProblem?: string | undefined;
  /** Belongs beside the submit button. */
  readonly formProblem?: string | undefined;
}

function formProblems(state: FormState): FormProblems {
  if (state.kind !== "problem") {
    return {};
  }
  return state.field === undefined ? { formProblem: state.text } : { fieldProblem: state.text };
}

export { formProblems };
