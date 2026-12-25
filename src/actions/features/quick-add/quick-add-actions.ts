"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import {
  LIST_PASSAGE_KIND,
  PASSAGE_ID,
} from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type { QuickAddGrimoires } from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { checkQuickAddText } from "@/util/features/quick-add/quick-add.ts";

const REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  text: z.string(),
  checkedOff: z.boolean().optional(),
});

// The user's active grimoires, each with the passages that take a task.
async function listQuickAddGrimoiresAction(): Promise<
  ActionResult<QuickAddGrimoires>
> {
  const user = await requireUser();
  return await refuseAppError(
    async (): Promise<ActionResult<QuickAddGrimoires>> => {
      const grimoires = await readActiveGrimoires(user.id);
      return {
        kind: "saved",
        grimoires: grimoires.map(({ id, name, sharing, passages }) => ({
          id,
          name,
          sharing,
          passages: passages.flatMap(
            ({ id: passageId, name: passageName, type }) => {
              const passageKind = LIST_PASSAGE_KIND.safeParse(type).data;
              if (passageKind === undefined) {
                return [];
              }
              return [{ id: passageId, name: passageName, type: passageKind }];
            },
          ),
        })),
      };
    },
    (text) => ({ kind: "problem", text }),
  );
}

async function saveQuickAddAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const user = await requireUser();
  const input = REQUEST.safeParse(request).data;
  if (input === undefined) {
    return { kind: "problem", text: QUICK_ADD_COPY.choosePassage };
  }
  const checked = checkQuickAddText(input.text);
  if ("problem" in checked) {
    return { kind: "problem", text: QUICK_ADD_COPY.problem(checked.problem) };
  }
  const { grimoireId, passageId } = input;
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const written = await writePassageContents(
        user.id,
        grimoireId,
        passageId,
        {
          kind: "quick-add",
          checkedOff: input.checkedOff,
          text: checked.text,
        },
      );
      if (written.kind === "invalid-text") {
        return { kind: "problem", text: QUICK_ADD_COPY.tooLongForPassage };
      }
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
  );
}

export { listQuickAddGrimoiresAction, saveQuickAddAction };
