"use server";

import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { SNOOZE_CHANGE, type SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";

// The Inbox ends one snooze only to undo it.
function actionOf(change: SnoozeChange): ActionName {
  if (change.kind === "unsnooze-all") {
    return "task.end-snoozes";
  }
  return change.snoozed ? "task.snooze" : "task.undo-change";
}

const changeSnoozesAction: UserAction<SnoozeChange> = userAction(
  { name: "task.snooze", schema: SNOOZE_CHANGE, failed: "inbox.failed" },
  async ({ t, user, record, refuse }, change) => {
    record.named(actionOf(change));
    if ((await changeSnoozes(user.id, change)).kind === "missing") {
      return refuse("missing", t("inbox.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { changeSnoozesAction };
