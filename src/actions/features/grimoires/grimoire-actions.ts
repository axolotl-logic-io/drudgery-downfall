"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { grimoireNameProblem } from "@/actions/features/grimoires/grimoire-name-problem.ts";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { MOTIVATION } from "@/domain/features/grimoires/grimoire-motivation.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { GRIMOIRE_STATUS } from "@/domain/features/grimoires/grimoire-status.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  changeGrimoireStatus,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { MOTIVATION_MAX } from "@/shared/constants/grimoires.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: GRIMOIRE_NAME,
  motivation: MOTIVATION,
});
const STATUS_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  status: GRIMOIRE_STATUS,
});

function startProblem(t: Translate, error: z.ZodError): InvalidInput {
  switch (error.issues[0]?.path[0]) {
    case "name":
      return grimoireNameProblem(t, error);
    case "motivation":
      return {
        text: t("newGrimoire.motivationTooLong", { max: MOTIVATION_MAX }),
        reason: "too-large",
        field: "motivation",
      };
    default:
      return { text: t("newGrimoire.invalid"), reason: "invalid-input" };
  }
}

const startGrimoireAction: UserAction<z.input<typeof START_REQUEST>, ActionProblem> = userAction(
  {
    name: "grimoire.create",
    schema: START_REQUEST,
    failed: "newGrimoire.failed",
    invalid: startProblem,
  },
  async ({ user, record }, { name, ...details }) => {
    const id = await startGrimoire(user.id, name, details);
    record.at({ grimoireId: id });
    record.saved();
    return redirect(grimoirePath(id), RedirectType.push);
  },
);

const changeGrimoireStatusAction: UserAction<z.infer<typeof STATUS_REQUEST>> = userAction(
  {
    name: "grimoire.change-status",
    schema: STATUS_REQUEST,
    failed: "grimoireStatus.failed",
    invalid: "grimoire.unavailable",
  },
  async ({ t, user, refuse }, { grimoireId, status }) => {
    if ((await changeGrimoireStatus(user.id, grimoireId, status)).kind === "missing") {
      return refuse("missing", t("grimoire.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { changeGrimoireStatusAction, startGrimoireAction };
