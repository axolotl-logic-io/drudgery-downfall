"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { GRIMOIRES_COPY } from "@/copy/grimoires.ts";
import type { RenameState } from "@/domain/grimoires/rename-state.ts";
import { GRIMOIRE_ID } from "@/domain/ids.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { renameGrimoire } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/shared/constants/grimoires.ts";
import { AppError } from "@/shared/errors/app-error.ts";
import { checkGrimoireName } from "@/shared/rules/grimoires/grimoire-name.ts";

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
  try {
    const { questId } = input.data;
    if ((await renameGrimoire(user.id, questId, checked.name)) === "missing") {
      notFound();
    }
    return { kind: "saved", name: checked.name };
  } catch (error) {
    if (error instanceof AppError) {
      return { kind: "invalid", message: error.message };
    }
    throw error;
  }
}

export { renameGrimoireAction };
