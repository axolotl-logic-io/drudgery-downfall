"use server";

import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import {
  SNOOZE_CHANGE,
  type SnoozeChange,
} from "@/domain/features/inbox/inbox-task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";

// The Inbox ends one snooze only to undo it.
function actionOf(change: SnoozeChange): ActionName {
  if (change.kind === "unsnooze-all") {
    return "task.end-snoozes";
  }
  return change.snoozed ? "task.snooze" : "task.undo-change";
}

async function changeSnoozesAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const change = SNOOZE_CHANGE.safeParse(request).data;
  if (change === undefined) {
    return await refuseInput("task.snooze", t("inbox.failed"));
  }
  return await refuseAppError(
    () =>
      recordAction(actionOf(change), async (record): Promise<ActionResult> => {
        const user = await requireUser();
        record.by(user.id);
        if (change.kind === "snooze") {
          record.at({ grimoireId: change.grimoireId });
        }
        const result = await changeSnoozes(user.id, change);
        if (result === "missing") {
          record.refused("missing");
          return { kind: "problem", text: t("inbox.unavailable") };
        }
        return { kind: "saved" };
      }),
    (text) => ({ kind: "problem", text }),
    t("inbox.failed"),
  );
}

export { changeSnoozesAction };
