"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { setFinishDay } from "@/server/features/passages/finish-day-writes.ts";

const FINISH_DAY_REQUEST = z.object({
  goalId: GOAL_ID,
  passageId: PASSAGE_ID,
  id: TASK_ID,
  date: z.iso.date(),
});

const setFinishDayAction: UserAction<z.infer<typeof FINISH_DAY_REQUEST>, ActionResult> = userAction(
  {
    name: "task.change-finish-day",
    schema: FINISH_DAY_REQUEST,
    failed: "goalHistory.finishDayFailed",
    invalid: "passages.changeProblems.invalid",
  },
  async ({ t, user, record, refuse }, change) => {
    record.at({ taskId: change.id });
    const { kind } = await setFinishDay(user.id, change);
    return kind === "saved" ? { kind } : refuse(kind, t(`goalHistory.finishDayProblems.${kind}`));
  },
);

export { setFinishDayAction };
