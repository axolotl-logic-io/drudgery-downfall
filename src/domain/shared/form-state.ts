type FormState<Saved = unknown, Problem extends string = "invalid"> =
  | { readonly kind: "idle" }
  | ({ readonly kind: "saved" } & Saved)
  | { readonly kind: Problem; readonly message: string };

export type { FormState };
