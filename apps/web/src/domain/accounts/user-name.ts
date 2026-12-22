// Why a value is not a name once trimmed: it holds a line break, it is
// longer than USER_NAME_MAX_LENGTH, or it holds a brace. A name with more
// than one problem gets the first in this order.
type UserNameProblem = "multi-line" | "too-long" | "braces";

// What checkUserName found: a name, no name (the user cleared it), or why the
// value isn't one.
type UserNameCheck =
  | { readonly kind: "valid"; readonly name: string }
  | { readonly kind: "cleared" }
  | { readonly kind: "refused"; readonly problem: UserNameProblem };

export type { UserNameCheck, UserNameProblem };
