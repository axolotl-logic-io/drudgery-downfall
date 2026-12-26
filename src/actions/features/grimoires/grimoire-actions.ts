"use server";

import { RedirectType, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { grimoireNameProblem } from "@/actions/features/grimoires/grimoire-name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { MOTIVATION_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { MOTIVATION } from "@/domain/features/grimoires/grimoire-motivation.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { GRIMOIRE_STATUS } from "@/domain/features/grimoires/grimoire-status.ts";
import type { StartGrimoireProblem } from "@/domain/features/grimoires/start-grimoire.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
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
    () =>
      recordAction(
        "grimoire.create",
        async (record): Promise<StartGrimoireProblem> => {
          const user = await requireUser();
          record.by(user.id);
          const parsed = START_REQUEST.safeParse(request);
          if (!parsed.success) {
            if (parsed.error.issues[0]?.path[0] === "motivation") {
              record.refused("too-large");
              return {
                kind: "problem",
                text: t("newGrimoire.motivationTooLong", {
                  max: MOTIVATION_MAX,
                }),
                field: "motivation",
              };
            }
            record.refused("invalid-input");
            return { kind: "problem", text: t("newGrimoire.invalid") };
          }
          const { submissionId, name, motivation } = parsed.data;
          const checked = GRIMOIRE_NAME.safeParse(name);
          if (!checked.success) {
            const { text, reason } = grimoireNameProblem(t, checked.error);
            record.refused(reason);
            return { kind: "problem", text, field: "name" };
          }
          const id = await startGrimoire(user.id, checked.data, {
            submissionId,
            motivation,
          });
          record.at({ grimoireId: id });
          record.saved();
          return redirect(grimoirePath(id), RedirectType.push);
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("newGrimoire.failed"),
  );
}

async function changeGrimoireStatusAction(
  request: unknown,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        "grimoire.change-status",
        async (record): Promise<ActionResult> => {
          const user = await requireUser();
          record.by(user.id);
          const change = STATUS_REQUEST.safeParse(request).data;
          if (change === undefined) {
            record.refused("invalid-input");
            return { kind: "problem", text: t("grimoire.unavailable") };
          }
          const { grimoireId, status } = change;
          record.at({ grimoireId });
          const outcome = await changeGrimoireStatus(
            user.id,
            grimoireId,
            status,
          );
          if (outcome === "missing") {
            record.refused("missing");
            return { kind: "problem", text: t("grimoire.unavailable") };
          }
          return { kind: "saved" };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("grimoireStatus.failed"),
  );
}

export { changeGrimoireStatusAction, startGrimoireAction };
