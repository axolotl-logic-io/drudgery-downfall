"use server";

import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type PassageHistoryRequest,
  type SavedPassageChange,
} from "@/domain/features/passages/task.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function changeTaskAction(
  request: unknown,
): Promise<GrimoireActionResult<SavedPassageChange>> {
  const user = await requireUser();
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  return await refuseAppError(
    async (): Promise<GrimoireActionResult<SavedPassageChange>> => {
      const { questId, listId, change } = input.data;
      const written = await writePassageContents(
        user.id,
        questId,
        listId,
        change,
      );
      if (change.kind === "place" && written.result === "unchanged") {
        return { kind: "saved" };
      }
      if (written.result !== "saved") {
        return {
          kind: "problem",
          text: PASSAGES_COPY.changeProblems[written.result],
        };
      }
      if (change.kind === "move" || change.kind === "place") {
        return { kind: "saved" };
      }
      let kind: PassageHistoryRequest["change"]["kind"] = "undo";
      if (change.kind === "undo") {
        kind = "redo";
      }
      return savedPassageChange({ questId, listId }, written.version, kind);
    },
    (text) => ({ kind: "problem", text }),
  );
}

export { changeTaskAction };
