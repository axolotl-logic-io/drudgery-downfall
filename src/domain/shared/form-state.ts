import type { ActionResult, SavedAction } from "@/domain/shared/action-result.ts";

/** What a form that works without JavaScript keeps between submissions. */
type FormState<Saved extends SavedAction = SavedAction> =
  { readonly kind: "idle" } | ActionResult<Saved>;

export type { FormState };
