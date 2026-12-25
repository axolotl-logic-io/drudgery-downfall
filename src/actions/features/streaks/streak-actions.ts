"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  type SavedPassageChange,
  TASK_NUMBER,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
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
  const mark = MARK_REQUEST.safeParse(request).data;
  if (mark === undefined) {
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  const { grimoireId } = mark;
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const user = await requireUser();
      const marked = await markTaskPeriod(user.id, grimoireId, mark);
      if (marked.kind !== "saved") {
        return { kind: "problem", text: HOME_COPY.markUnavailable };
      }
      if (marked.change === undefined) {
        return { kind: "saved" };
      }
      const { passageId, version } = marked.change;
      return savedPassageChange({ grimoireId, passageId }, version);
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.saveFailed,
  );
}

export { markTaskPeriodAction };
