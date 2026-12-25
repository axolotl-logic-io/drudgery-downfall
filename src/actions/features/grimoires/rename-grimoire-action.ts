"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ grimoireId: GRIMOIRE_ID, name: z.string() });

// Renames a grimoire. A form without the ID of a grimoire gets the same answer
// as a grimoire that is gone: neither names a grimoire to rename.
async function renameGrimoireAction(form: FormData): Promise<ActionResult> {
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const input = RENAME_FORM.safeParse(Object.fromEntries(form)).data;
      if (input === undefined) {
        return { kind: "problem", text: GRIMOIRE_COPY.unavailable };
      }
      const name = GRIMOIRE_NAME.safeParse(input.name);
      if (!name.success) {
        return {
          kind: "problem",
          text: GRIMOIRES_COPY.nameProblem(name.error.issues[0]?.message),
        };
      }
      if (
        (await renameGrimoire(user.id, input.grimoireId, name.data)) ===
        "missing"
      ) {
        return { kind: "problem", text: GRIMOIRE_COPY.unavailable };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.saveFailed,
  );
}

export { renameGrimoireAction };
