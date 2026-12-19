"use server";

import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { renameGrimoire } from "@/server/writes/grimoires/store.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import type { RenameState } from "@/shared/contracts/grimoires/rename-state.ts";
import {
  checkGrimoireName,
  GRIMOIRE_NAME_MAX_LENGTH,
} from "@/shared/domain/grimoires/grimoire-name.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { GRIMOIRES_COPY } from "@/shared/presentation/copy/grimoires.ts";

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
    if (!(await renameGrimoire(user.id, input.data.questId, checked.name))) {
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
