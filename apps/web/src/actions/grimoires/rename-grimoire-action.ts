"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { renameGrimoire } from "@/server/writes/grimoires/store.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import type { RenameState } from "@/shared/contracts/grimoires/rename-state.ts";
import { GRIMOIRE_NAME } from "@/shared/domain/grimoires/grimoire-name.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";

const RENAME_FORM = z.object({ questId: GRIMOIRE_ID, name: GRIMOIRE_NAME });

async function renameGrimoireAction(
  _previous: RenameState,
  form: FormData,
): Promise<RenameState> {
  const user = await requireUser();
  const input = RENAME_FORM.safeParse(Object.fromEntries(form));
  if (!input.success) {
    return { kind: "invalid", message: input.error.issues[0]?.message ?? "" };
  }
  try {
    if (!(await renameGrimoire(user.id, input.data.questId, input.data.name))) {
      notFound();
    }
    return { kind: "saved", name: input.data.name };
  } catch (error) {
    if (error instanceof AppError) {
      return { kind: "invalid", message: error.message };
    }
    throw error;
  }
}

export { renameGrimoireAction };
