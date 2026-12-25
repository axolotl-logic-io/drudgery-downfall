interface SavedAction {
  readonly kind: "saved";
  readonly message?: string;
}

interface ActionProblem {
  readonly kind: "problem";
  readonly text?: string;
}

type ActionResult<Saved extends SavedAction = SavedAction> =
  Saved | ActionProblem;

export type { ActionProblem, ActionResult, SavedAction };
