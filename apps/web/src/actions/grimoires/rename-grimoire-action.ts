"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { AppError } from "@/errors/app-error.ts";
import { GRIMOIRE_NAME } from "@/grimoires/grimoire-name.ts";
import { renameGrimoire } from "@/grimoires/store.ts";
import { GRIMOIRE_ID } from "@/ids.ts";
import type { RenameState } from "@/ui/rename-state.ts";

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
