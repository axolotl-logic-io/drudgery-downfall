"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRES_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ questId: GRIMOIRE_ID, name: z.string() });

async function renameGrimoireAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState<{ readonly name: string }>> {
  const user = await requireUser();
  const input = RENAME_FORM.safeParse(Object.fromEntries(form));
  if (!input.success) {
    return { kind: "invalid", message: input.error.issues[0]?.message ?? "" };
  }
  const name = GRIMOIRE_NAME.safeParse(input.data.name);
  if (!name.success) {
    return {
      kind: "invalid",
      message: GRIMOIRES_COPY.nameProblem(name.error.issues[0]?.message),
    };
  }
  return await refuseAppError(
    async (): Promise<FormState<{ readonly name: string }>> => {
      const { questId } = input.data;
      if ((await renameGrimoire(user.id, questId, name.data)) === "missing") {
        notFound();
      }
      return { kind: "saved", name: name.data };
    },
    (message) => ({ kind: "invalid", message }),
  );
}

export { renameGrimoireAction };
