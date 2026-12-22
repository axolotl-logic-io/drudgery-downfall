// The result of saving the user's name. A storage failure throws for the
// error boundary.
type SetNameResult =
  | { readonly kind: "saved" }
  | { readonly kind: "invalid"; readonly message: string };

type SetNameState = { readonly kind: "idle" } | SetNameResult;

export type { SetNameResult, SetNameState };
