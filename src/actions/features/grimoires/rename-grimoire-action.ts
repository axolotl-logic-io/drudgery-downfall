"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ grimoireId: GRIMOIRE_ID, name: z.string() });

// Renames a grimoire. A form without the ID of a grimoire gets the same answer
// as a grimoire that is gone: neither names a grimoire to rename.
async function renameGrimoireAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState<{ readonly name: string }>> {
  return await refuseAppError(
    async (): Promise<FormState<{ readonly name: string }>> => {
      const user = await requireUser();
      const input = RENAME_FORM.safeParse(Object.fromEntries(form)).data;
      if (input === undefined) {
        return { kind: "invalid", message: GRIMOIRE_COPY.unavailable };
      }
      const name = GRIMOIRE_NAME.safeParse(input.name);
      if (!name.success) {
        return {
          kind: "invalid",
          message: GRIMOIRES_COPY.nameProblem(name.error.issues[0]?.message),
        };
      }
      if (
        (await renameGrimoire(user.id, input.grimoireId, name.data)) ===
        "missing"
      ) {
        return { kind: "invalid", message: GRIMOIRE_COPY.unavailable };
      }
      return { kind: "saved", name: name.data };
    },
    (message) => ({ kind: "invalid", message }),
  );
}

export { renameGrimoireAction };
