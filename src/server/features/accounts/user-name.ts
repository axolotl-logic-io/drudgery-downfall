import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";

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
  return { kind: "valid", name };
}

export { checkUserName };
