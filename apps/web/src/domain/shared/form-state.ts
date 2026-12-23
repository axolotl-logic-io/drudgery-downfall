// What a form's Server Action answered: nothing yet; saved, with what Saved
// adds; or a message about what went wrong. Problem names what can go wrong,
// for a form that shows a refused value and a failed request apart.
type FormState<Saved = unknown, Problem extends string = "invalid"> =
  | { readonly kind: "idle" }
  | ({ readonly kind: "saved" } & Saved)
  | { readonly kind: Problem; readonly message: string };

export type { FormState };
