"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { FEEDBACK_TEXT } from "@/domain/features/feedback/feedback-text.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { saveFeedback } from "@/server/features/feedback/feedback-writes.ts";
import { systemNow } from "@/shared/clock.ts";

// Anyone can send feedback. The account comes from the session, so the browser
// can't choose it.
async function sendFeedbackAction(feedback: string): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("feedback.send", async (record): Promise<ActionResult> => {
        const user = await currentUser();
        if (user !== undefined) {
          record.by(user.id);
        }
        const text = FEEDBACK_TEXT.safeParse(feedback);
        if (!text.success) {
          record.refused("invalid-text");
          return { kind: "problem", text: t("feedback.failed") };
        }
        const answer = await saveFeedback({
          text: text.data,
          user: user?.id,
          headers: await headers(),
          now: systemNow(),
        });
        if (answer === "limited") {
          record.refused("limited");
          return { kind: "problem", text: t("feedback.limited") };
        }
        return { kind: "saved" };
      }),
    (text): ActionResult => ({ kind: "problem", text }),
    t("feedback.failed"),
  );
}

export { sendFeedbackAction };
