// A name is short, trimmed, on one line and without braces. The users
// table's users_name_normalized check is a little looser: it allows Unicode's
// line and paragraph separators, which this refuses.

import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";

const BRACE = /[{}]/u;

// The value trimmed, as a name; cleared when nothing is left; or the reason
// it is refused.
function checkUserName(value: string): UserNameCheck {
  const name = value.trim();
  if (name === "") {
    return { kind: "cleared" };
  }
  if (LINE_BREAK.test(name)) {
    return { kind: "refused", problem: "multi-line" };
  }
  if (!isWithinLength(name, USER_NAME_MAX)) {
    return { kind: "refused", problem: "too-long" };
  }
  if (BRACE.test(name)) {
    return { kind: "refused", problem: "braces" };
  }
  return { kind: "valid", name };
}

export { checkUserName };
