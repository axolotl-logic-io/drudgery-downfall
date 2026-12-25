"use server";

import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import {
  QUICK_ADD_REQUEST,
  type QuickAddGrimoires,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

// The user's active grimoires, each with the passages that take a task.
async function listQuickAddGrimoiresAction(): Promise<
  ActionResult<QuickAddGrimoires>
> {
  return await refuseAppError(
    async (): Promise<ActionResult<QuickAddGrimoires>> => {
      const user = await requireUser();
      const grimoires = await readActiveGrimoires(user.id);
      return {
        kind: "saved",
        grimoires: grimoires.map(({ id, name, sharing, passages }) => ({
          id,
          name,
          sharing,
          passages,
        })),
      };
    },
    (text) => ({ kind: "problem", text }),
    QUICK_ADD_COPY.loadFailed,
  );
}

async function saveQuickAddAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const input = QUICK_ADD_REQUEST.safeParse(request);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "text") {
      return { kind: "problem", text: QUICK_ADD_COPY.problem(issue.message) };
    }
    return { kind: "problem", text: QUICK_ADD_COPY.choosePassage };
  }
  const { grimoireId, passageId, ...task } = input.data;
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const user = await requireUser();
      const written = await writePassageContents(
        user.id,
        grimoireId,
        passageId,
        { kind: "quick-add", ...task },
      );
      if (written.kind === "duplicate") {
        return {
          kind: "problem",
          text: GRIMOIRE_OVERVIEW_COPY.adder.already(
            written.text,
            written.checkedOff,
          ),
        };
      }
      if (written.kind === "inactive") {
        return { kind: "problem", text: PASSAGES_COPY.changeProblems.inactive };
      }
      if (written.kind !== "saved") {
        return { kind: "problem", text: QUICK_ADD_COPY.passageUnavailable };
      }
      return savedPassageChange({ grimoireId, passageId }, written.version);
    },
    (text) => ({ kind: "problem", text }),
    QUICK_ADD_COPY.failed,
  );
}

export { listQuickAddGrimoiresAction, saveQuickAddAction };
