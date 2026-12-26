"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import {
  type SavedPassageChange,
  TASK_NUMBER,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";

const MARK_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  date: z.iso.date(),
  number: TASK_NUMBER,
  done: z.boolean(),
});

async function markTaskPeriodAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const t = await getTranslations();
  const mark = MARK_REQUEST.safeParse(request).data;
  if (mark === undefined) {
    return await refuseInput(
      "task.mark-period",
      t("passages.changeProblems.invalid"),
    );
  }
  const { grimoireId } = mark;
  return await refuseAppError(
    () =>
      recordAction(
        "task.mark-period",
        async (record): Promise<ActionResult<SavedPassageChange>> => {
          const user = await requireUser();
          record.by(user.id);
          record.at({ grimoireId });
          const marked = await markTaskPeriod(user.id, grimoireId, mark);
          if (marked.kind !== "saved") {
            record.refused(marked.kind);
            return { kind: "problem", text: t("home.markUnavailable") };
          }
          if (marked.change === undefined) {
            return { kind: "saved" };
          }
          const { passageId, version } = marked.change;
          record.at({ passageId });
          return savedPassageChange({ grimoireId, passageId }, version);
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("home.markFailed"),
  );
}

export { markTaskPeriodAction };
