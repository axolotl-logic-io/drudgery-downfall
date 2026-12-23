"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { USER_NAME_MAX_LENGTH } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import type {
  SetNameResult,
  SetNameState,
} from "@/domain/features/accounts/set-name-state.ts";
import type { UserNameProblem } from "@/domain/features/accounts/user-name.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { saveUserName } from "@/server/features/accounts/users-writes.ts";

const SET_NAME_FORM = z.object({ name: z.string() });

// What the form says for a refused name.
function refusal(problem: UserNameProblem): string {
  switch (problem) {
    case "multi-line":
      return ACCOUNT_COPY.nameMultiLine;
    case "too-long":
      return ACCOUNT_COPY.nameTooLong(USER_NAME_MAX_LENGTH);
    case "braces":
      return ACCOUNT_COPY.nameBraces;
    default: {
      const unhandled: never = problem;
      return unhandled;
    }
  }
}

// Saves their name, trimmed, or says why
// the name won't do. It saves only the signed-in user's own name: the form
// names no user.
async function setNameAction(
  _state: SetNameState,
  formData: FormData,
): Promise<SetNameResult> {
  const user = await requireUser();
  const form = SET_NAME_FORM.safeParse(Object.fromEntries(formData));
  if (!form.success) {
    notFound();
  }
  const check = checkUserName(form.data.name);
  if (check.kind !== "valid") {
    let message: string = ACCOUNT_COPY.nameRequired;
    if (check.kind === "refused") {
      message = refusal(check.problem);
    }
    return { kind: "invalid", message };
  }
  await saveUserName(user.id, check.name);
  return { kind: "saved" };
}

export { setNameAction };
