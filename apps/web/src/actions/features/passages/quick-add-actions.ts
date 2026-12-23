"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import {
  LIST_PASSAGE_KIND,
  PASSAGE_ID,
} from "@/domain/features/passages/passage.ts";
import type { QuickAddGrimoire } from "@/domain/features/passages/quick-add.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { checkQuickAddText } from "@/util/features/passages/quick-add.ts";

type QuickAddResult =
  | SavedPassageChange
  | {
      readonly kind: "problem";
      readonly text:
        | typeof QUICK_ADD_COPY.choosePassage
        | typeof QUICK_ADD_COPY.passageUnavailable
        | typeof QUICK_ADD_COPY.tooLongForPassage
        | ReturnType<typeof QUICK_ADD_COPY.problem>;
    };

const REQUEST = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  text: z.string(),
  checkedOff: z.boolean().optional(),
});

async function listQuickAddGrimoires(): Promise<QuickAddGrimoire[]> {
  const user = await requireUser();
  const quests = await readActiveGrimoires(user.id);
  return quests.map(({ id, name, sharing, passages }) => ({
    id,
    name,
    sharing,
    // Only list passages can take Quick Add entries.
    passages: passages.flatMap(({ id: listId, name: passageName, type }) => {
      const itemType = LIST_PASSAGE_KIND.safeParse(type).data;
      if (itemType === undefined) {
        return [];
      }
      return [{ id: listId, name: passageName, type: itemType }];
    }),
  }));
}

async function saveQuickAdd(request: unknown): Promise<QuickAddResult> {
  const user = await requireUser();
  const input = REQUEST.safeParse(request).data;
  if (input === undefined) {
    return { kind: "problem", text: QUICK_ADD_COPY.choosePassage };
  }
  const checked = checkQuickAddText(input.text);
  if ("problem" in checked) {
    return { kind: "problem", text: QUICK_ADD_COPY.problem(checked.problem) };
  }
  const { questId, listId } = input;
  const written = await writePassageContents(user.id, questId, listId, {
    kind: "quick-add",
    checkedOff: input.checkedOff,
    text: checked.text,
  });
  if (written.result === "invalid-text") {
    return { kind: "problem", text: QUICK_ADD_COPY.tooLongForPassage };
  }
  if (written.result !== "saved") {
    return { kind: "problem", text: QUICK_ADD_COPY.passageUnavailable };
  }
  return savedPassageChange({ questId, listId }, written.version);
}

export { listQuickAddGrimoires, saveQuickAdd };
