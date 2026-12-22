"use server";

import { z } from "zod";
import { QUICK_ADD_COPY } from "@/copy/quick-add.ts";
import { GRIMOIRE_ID } from "@/domain/ids.ts";
import { LIST_PASSAGE_KIND, PASSAGE_ID } from "@/domain/passages/passage.ts";
import type { QuickAddGrimoire } from "@/domain/passages/quick-add.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { listGrimoires } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { checkQuickAddText } from "@/shared/rules/passages/quick-add.ts";

type QuickAddResult =
  | { readonly kind: "saved" }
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
  const quests = await listGrimoires(user.id);
  const offered = await Promise.all(
    quests
      .filter(({ status }) => status === "active")
      .map(async ({ id, name, sharing }) => {
        const passages = await readPassages(user.id, id);
        return [
          {
            id,
            name,
            sharing,
            // Only list passages can take Quick Add entries.
            passages: passages.flatMap(
              ({ id: listId, name: passageName, type }) => {
                const itemType = LIST_PASSAGE_KIND.safeParse(type).data;
                if (itemType === undefined) {
                  return [];
                }
                return [{ id: listId, name: passageName, type: itemType }];
              },
            ),
          },
        ];
      }),
  );
  return offered.flat();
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
  const { result } = await writePassageContents(user.id, questId, listId, {
    kind: "quick-add",
    checkedOff: input.checkedOff,
    text: checked.text,
  });
  if (result === "invalid-text") {
    return { kind: "problem", text: QUICK_ADD_COPY.tooLongForPassage };
  }
  if (result !== "saved") {
    return { kind: "problem", text: QUICK_ADD_COPY.passageUnavailable };
  }
  return { kind: "saved" };
}

export { listQuickAddGrimoires, saveQuickAdd };
