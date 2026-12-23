"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { saveUserName } from "@/server/features/accounts/users-writes.ts";

const SET_NAME_FORM = z.object({ name: z.string() });

// Saves their name, trimmed, or says why
// the name won't do. It saves only the signed-in user's own name: the form
// names no user.
async function setNameAction(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const form = SET_NAME_FORM.safeParse(Object.fromEntries(formData));
  if (!form.success) {
    notFound();
  }
  const check = checkUserName(form.data.name);
  if (check.kind !== "valid") {
    let message: string = ACCOUNT_COPY.nameRequired;
    if (check.kind === "refused") {
      message = ACCOUNT_COPY.nameProblems[check.problem];
    }
    return { kind: "invalid", message };
  }
  await saveUserName(user.id, check.name);
  return { kind: "saved" };
}

export { setNameAction };
