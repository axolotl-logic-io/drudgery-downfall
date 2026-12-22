// The Continue form's state: as first shown, after a refused name, or after
// a request that got no answer.
type ContinueSignInState =
  | { readonly kind: "idle" }
  | { readonly kind: "invalid" | "error"; readonly message: string };

export type { ContinueSignInState };
