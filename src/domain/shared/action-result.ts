interface SavedAction {
  readonly kind: "saved";
  readonly message?: string;
}

interface ActionProblem {
  readonly kind: "problem";
  readonly text?: string;
  /** Names the form field to fix, when the problem is with one field. */
  readonly field?: string;
}

interface ShownProblem extends ActionProblem {
  readonly text: string;
}

type ActionResult<Saved extends SavedAction = SavedAction> = Saved | ActionProblem;

export type { ActionProblem, ActionResult, SavedAction, ShownProblem };
