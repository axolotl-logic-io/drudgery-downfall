"use server";

import { z } from "zod";
import { grimoireNameProblem } from "@/actions/features/grimoires/grimoire-name-problem.ts";
import {
  type InvalidInput,
  type UserAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ grimoireId: GRIMOIRE_ID, name: GRIMOIRE_NAME });

const renameGrimoireAction: UserAction<FormData> = userFormAction(
  {
    name: "grimoire.rename",
    schema: RENAME_FORM,
    failed: "grimoire.nameFailed",
    invalid: (t: Translate, error: z.ZodError): InvalidInput =>
      error.issues[0]?.path[0] === "name"
        ? grimoireNameProblem(t, error)
        : { text: t("grimoire.unavailable"), reason: "invalid-input" },
  },
  async ({ t, user, refuse }, { grimoireId, name }) => {
    if ((await renameGrimoire(user.id, grimoireId, name)).kind === "missing") {
      return refuse("missing", t("grimoire.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { renameGrimoireAction };
