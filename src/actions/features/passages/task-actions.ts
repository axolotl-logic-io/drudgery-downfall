"use server";

import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type SavedPassageChange,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function changeTaskAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    const [, field, part] = input.error.issues[0]?.path ?? [];
    if (field === "text" || (field === "texts" && part !== undefined)) {
      return { kind: "problem", text: PASSAGES_COPY.invalidText };
    }
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const user = await requireUser();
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
      if (written.kind === "duplicate") {
        const already =
          change.kind === "move"
            ? PASSAGES_COPY.alreadyThere
            : GRIMOIRE_OVERVIEW_COPY.adder.already;
        return {
          kind: "problem",
          text: already(written.text, written.checkedOff),
        };
      }
      if (written.kind !== "saved") {
        return {
          kind: "problem",
          text: PASSAGES_COPY.changeProblems[written.kind],
        };
      }
      if (
        change.kind === "move" ||
        change.kind === "place" ||
        change.kind === "undo"
      ) {
        return { kind: "saved" };
      }
      return savedPassageChange({ grimoireId, passageId }, written.version);
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.changeFailed,
  );
}

export { changeTaskAction };
