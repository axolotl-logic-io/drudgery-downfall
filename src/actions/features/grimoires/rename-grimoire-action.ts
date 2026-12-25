"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const RENAME_FORM = z.object({ grimoireId: GRIMOIRE_ID, name: z.string() });

async function renameGrimoireAction(form: FormData): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const input = RENAME_FORM.safeParse(Object.fromEntries(form)).data;
      if (input === undefined) {
        return { kind: "problem", text: t("grimoire.unavailable") };
      }
      const name = GRIMOIRE_NAME.safeParse(input.name);
      if (!name.success) {
        return {
          kind: "problem",
          text: t("grimoireName.nameProblem", {
            problem: name.error.issues[0]?.message ?? "missing",
            max: GRIMOIRE_NAME_MAX,
          }),
        };
      }
      if (
        (await renameGrimoire(user.id, input.grimoireId, name.data)) ===
        "missing"
      ) {
        return { kind: "problem", text: t("grimoire.unavailable") };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    t("grimoire.nameFailed"),
  );
}

export { renameGrimoireAction };
