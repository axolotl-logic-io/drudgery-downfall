"use server";

import { RedirectType, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  GRIMOIRE_NAME_MAX,
  MOTIVATION_MAX,
} from "@/constants/features/grimoires/grimoires.ts";
import { MOTIVATION } from "@/domain/features/grimoires/grimoire-motivation.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { GRIMOIRE_STATUS } from "@/domain/features/grimoires/grimoire-status.ts";
import type { StartGrimoireProblem } from "@/domain/features/grimoires/start-grimoire.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  changeGrimoireStatus,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: z.string(),
  motivation: MOTIVATION,
});
const STATUS_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  status: GRIMOIRE_STATUS,
});

async function startGrimoireAction(
  request: unknown,
): Promise<StartGrimoireProblem> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<StartGrimoireProblem> => {
      const user = await requireUser();
      const parsed = START_REQUEST.safeParse(request);
      if (!parsed.success) {
        if (parsed.error.issues[0]?.path[0] === "motivation") {
          return {
            kind: "problem",
            text: t("newGrimoire.motivationTooLong", { max: MOTIVATION_MAX }),
            field: "motivation",
          };
        }
        return { kind: "problem", text: t("newGrimoire.invalid") };
      }
      const { submissionId, name, motivation } = parsed.data;
      const checked = GRIMOIRE_NAME.safeParse(name);
      if (!checked.success) {
        return {
          kind: "problem",
          text: t("grimoireName.nameProblem", {
            problem: checked.error.issues[0]?.message ?? "missing",
            max: GRIMOIRE_NAME_MAX,
          }),
          field: "name",
        };
      }
      const id = await startGrimoire(user.id, checked.data, {
        submissionId,
        motivation,
      });
      return redirect(grimoirePath(id), RedirectType.push);
    },
    (text) => ({ kind: "problem", text }),
    t("newGrimoire.failed"),
  );
}

async function changeGrimoireStatusAction(
  request: unknown,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const change = STATUS_REQUEST.safeParse(request).data;
      if (
        change === undefined ||
        (await changeGrimoireStatus(
          user.id,
          change.grimoireId,
          change.status,
        )) !== "saved"
      ) {
        return { kind: "problem", text: t("grimoire.unavailable") };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    t("grimoireStatus.failed"),
  );
}

export { changeGrimoireStatusAction, startGrimoireAction };
