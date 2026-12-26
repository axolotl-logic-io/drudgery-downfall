"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { grimoireNameProblem } from "@/actions/features/grimoires/grimoire-name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ grimoireId: GRIMOIRE_ID, name: z.string() });

async function renameGrimoireAction(form: FormData): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("grimoire.rename", async (record): Promise<ActionResult> => {
        const user = await requireUser();
        record.by(user.id);
        const input = RENAME_FORM.safeParse(Object.fromEntries(form)).data;
        if (input === undefined) {
          record.refused("invalid-input");
          return { kind: "problem", text: t("grimoire.unavailable") };
        }
        record.at({ grimoireId: input.grimoireId });
        const name = GRIMOIRE_NAME.safeParse(input.name);
        if (!name.success) {
          const { text, reason } = grimoireNameProblem(t, name.error);
          record.refused(reason);
          return { kind: "problem", text };
        }
        if (
          (await renameGrimoire(user.id, input.grimoireId, name.data)) ===
          "missing"
        ) {
          record.refused("missing");
          return { kind: "problem", text: t("grimoire.unavailable") };
        }
        return { kind: "saved" };
      }),
    (text) => ({ kind: "problem", text }),
    t("grimoire.nameFailed"),
  );
}

export { renameGrimoireAction };
