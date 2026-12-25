"use server";

import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { SNOOZE_CHANGE } from "@/domain/features/inbox/inbox-task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";

async function changeSnoozesAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const change = SNOOZE_CHANGE.safeParse(request).data;
  if (change === undefined) {
    return { kind: "problem", text: t("inbox.failed") };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const result = await changeSnoozes(user.id, change);
      if (result === "missing") {
        return { kind: "problem", text: t("inbox.unavailable") };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    t("inbox.failed"),
  );
}

export { changeSnoozesAction };
