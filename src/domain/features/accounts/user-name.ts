// Why a value is not a name once trimmed: it holds a line break, or it is
// longer than USER_NAME_MAX. A name with both problems gets the first.
type UserNameProblem = "multi-line" | "too-long";

// What checkUserName found: a name, no name (the user cleared it), or why the
// value isn't one.
type UserNameCheck =
  | { readonly kind: "valid"; readonly name: string }
  | { readonly kind: "cleared" }
  | { readonly kind: "refused"; readonly problem: UserNameProblem };

export type { UserNameCheck };
