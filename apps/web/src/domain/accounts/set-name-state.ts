// The result of saving the user's name. A storage failure throws,
// and the form says the name was not saved.
type SetNameResult =
  | { readonly kind: "saved" }
  | { readonly kind: "invalid"; readonly message: string };

type SetNameState = { readonly kind: "idle" } | SetNameResult;

export type { SetNameResult, SetNameState };
