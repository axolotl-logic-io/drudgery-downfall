"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ACCOUNT_COPY, nameProblem } from "@/copy/features/accounts/account.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";

// A missing or non-text name reads as an empty one, which the form refuses.
const NAME_FIELD = z.string().catch("");

type NameState = FormState<unknown, "invalid" | "error">;

// Saves their name, trimmed, or says why the name won't do. It saves only
// the signed-in user's own name: the form names no user.
async function setNameAction(
  _state: NameState,
  formData: FormData,
): Promise<NameState> {
  return await refuseAppError(
    async (): Promise<NameState> => {
      const user = await requireUser();
      const check = checkUserName(NAME_FIELD.parse(formData.get("name")));
      if (check.kind !== "valid") {
        return {
          kind: "invalid",
          message: nameProblem(check) ?? ACCOUNT_COPY.nameRequired,
        };
      }
      await saveUserName(user.id, check.name);
      return { kind: "saved" };
    },
    (message) => ({ kind: "error", message }),
  );
}

export { setNameAction };
