"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { type SavedPassageChange, TASK_NUMBER } from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";

const MARK_REQUEST = z.object({
  goalId: GOAL_ID,
  date: z.iso.date(),
  number: TASK_NUMBER,
  done: z.boolean(),
});

const markHabitDayAction: UserAction<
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
    const { goalId } = mark;
    const marked = await markHabitDay(user.id, goalId, mark);
    if (marked.kind !== "saved") {
      const text =
        marked.kind === "inactive" ? "passages.changeProblems.inactive" : "home.markUnavailable";
      return refuse(marked.kind, t(text));
    }
    if (marked.change === undefined) {
      return { kind: "saved" };
    }
    const { passageId, version } = marked.change;
    record.at({ passageId });
    return savedPassageChange({ goalId, passageId }, version);
  },
);

export { markHabitDayAction };
