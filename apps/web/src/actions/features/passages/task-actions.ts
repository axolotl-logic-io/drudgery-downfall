"use server";

import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type PassageHistoryRequest,
  type SavedPassageChange,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function changeTaskAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const user = await requireUser();
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const { grimoireId, passageId, change } = input.data;
      const written = await writePassageContents(
        user.id,
        grimoireId,
        passageId,
        change,
      );
      if (change.kind === "place" && written.kind === "unchanged") {
        return { kind: "saved" };
      }
      if (written.kind !== "saved") {
        return {
          kind: "problem",
          text: PASSAGES_COPY.changeProblems[written.kind],
        };
      }
      if (change.kind === "move" || change.kind === "place") {
        return { kind: "saved" };
      }
      const kind: PassageHistoryRequest["change"]["kind"] =
        change.kind === "undo" ? "redo" : "undo";
      return savedPassageChange(
        { grimoireId, passageId },
        written.version,
        kind,
      );
    },
    (text) => ({ kind: "problem", text }),
  );
}

export { changeTaskAction };
