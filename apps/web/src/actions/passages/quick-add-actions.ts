"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { readGrimoireToday } from "@/server/reads/passages/date-store.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { listGrimoires } from "@/server/writes/grimoires/store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import {
  PASSAGE_ID,
  SPELL_PASSAGE_KIND,
} from "@/shared/domain/passages/passage.ts";
import {
  checkQuickAddText,
  type QuickAddGrimoire,
} from "@/shared/domain/passages/quick-add.ts";
import { SPELL_DAY } from "@/shared/domain/passages/spell.ts";
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";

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
  day: SPELL_DAY.optional(),
  checkedOff: z.boolean().optional(),
});

async function listQuickAddGrimoires(): Promise<QuickAddGrimoire[]> {
  const user = await requireUser();
  const quests = await listGrimoires(user.id);
  const offered = await Promise.all(
    quests
      .filter(({ status }) => status === "active")
      .map(async ({ id, name, sharing }) => {
        const [passages, today] = await Promise.all([
          readPassages(user.id, id),
          readGrimoireToday(user.id, id),
        ]);
        if (today === undefined) {
          return [];
        }
        return [
          {
            id,
            name,
            sharing,
            today,
            // Only item lists can take Quick Add entries.
            passages: passages.flatMap(
              ({ id: listId, name: passageName, type }) => {
                const itemType = SPELL_PASSAGE_KIND.safeParse(type).data;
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
    day: input.day,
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
