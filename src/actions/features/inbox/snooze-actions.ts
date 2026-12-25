"use server";

import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { SNOOZE_CHANGE } from "@/domain/features/inbox/inbox-task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";

// Snoozes a task in the user's own Inbox, or ends one or all of their snoozes.
async function changeSnoozesAction(request: unknown): Promise<ActionResult> {
  const change = SNOOZE_CHANGE.safeParse(request).data;
  if (change === undefined) {
    return { kind: "problem", text: INBOX_COPY.failed };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const result = await changeSnoozes(user.id, change);
      if (result === "missing") {
        return { kind: "problem", text: INBOX_COPY.unavailable };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    INBOX_COPY.failed,
  );
}

export { changeSnoozesAction };
