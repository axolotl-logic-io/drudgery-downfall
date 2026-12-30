"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { type SavedPassageChange, TASK_NUMBER } from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";

const MARK_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  date: z.iso.date(),
  number: TASK_NUMBER,
  done: z.boolean(),
});

const markTaskPeriodAction: UserAction<
  z.infer<typeof MARK_REQUEST>,
  ActionResult<SavedPassageChange>
> = userAction(
  {
    name: "task.mark-period",
    schema: MARK_REQUEST,
    failed: "home.markFailed",
    invalid: "passages.changeProblems.invalid",
  },
  async ({ t, user, record, refuse }, mark) => {
    const { grimoireId } = mark;
    const marked = await markTaskPeriod(user.id, grimoireId, mark);
    if (marked.kind !== "saved") {
      return refuse(marked.kind, t("home.markUnavailable"));
    }
    if (marked.change === undefined) {
      return { kind: "saved" };
    }
    const { passageId, version } = marked.change;
    record.at({ passageId });
    return savedPassageChange({ grimoireId, passageId }, version);
  },
);

export { markTaskPeriodAction };
