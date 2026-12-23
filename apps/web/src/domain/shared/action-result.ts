// What a Server Action answers: saved, with what Saved adds, or why it did not
// save. Without a text, the browser says that the save failed.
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
