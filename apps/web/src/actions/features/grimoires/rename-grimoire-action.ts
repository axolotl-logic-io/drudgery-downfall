"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRES_COPY } from "@/copy/features/grimoires/grimoires.ts";
import type { RenameState } from "@/domain/features/grimoires/rename-state.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";
import { checkGrimoireName } from "@/util/features/grimoires/grimoire-name.ts";

const RENAME_FORM = z.object({ questId: GRIMOIRE_ID, name: z.string() });

async function renameGrimoireAction(
  _previous: RenameState,
  form: FormData,
): Promise<RenameState> {
  const user = await requireUser();
  const input = RENAME_FORM.safeParse(Object.fromEntries(form));
  if (!input.success) {
    return { kind: "invalid", message: input.error.issues[0]?.message ?? "" };
  }
  const checked = checkGrimoireName(input.data.name);
  if (checked.kind !== "named") {
    return {
      kind: "invalid",
      message: GRIMOIRES_COPY.nameProblem(
        checked.kind,
        GRIMOIRE_NAME_MAX_LENGTH,
      ),
    };
  }
  return await refuseAppError(
    async (): Promise<RenameState> => {
      const { questId } = input.data;
      if (
        (await renameGrimoire(user.id, questId, checked.name)) === "missing"
      ) {
        notFound();
      }
      return { kind: "saved", name: checked.name };
    },
    (message) => ({ kind: "invalid", message }),
  );
}

export { renameGrimoireAction };
