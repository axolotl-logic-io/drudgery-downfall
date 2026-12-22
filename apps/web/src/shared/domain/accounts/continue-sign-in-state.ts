type ContinueSignInState =
  | { readonly kind: "idle" }
  | { readonly kind: "invalid"; readonly message: string };

export type { ContinueSignInState };
