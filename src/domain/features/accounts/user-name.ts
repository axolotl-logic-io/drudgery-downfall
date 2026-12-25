type UserNameProblem = "multi-line" | "too-long";

type UserNameCheck =
  | { readonly kind: "valid"; readonly name: string }
  | { readonly kind: "cleared" }
  | { readonly kind: "refused"; readonly problem: UserNameProblem };

export type { UserNameCheck };
