"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  REFERENCE_CHANGE,
  type ReferenceChange,
} from "@/domain/features/zotero/zotero.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { moveZoteroReference } from "@/server/features/zotero/zotero-reference-moves.ts";
import { editZoteroReference } from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// What a Zotero button shows once it was pressed.
interface ZoteroResult {
  readonly ok: boolean;
  readonly message?: string;
}

const PASSAGE_ARGUMENTS = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
});

const REFERENCE_CHANGE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  change: REFERENCE_CHANGE,
});

// Validates the button's input and translates each write's outcome into
// feedback. An undefined message means the action succeeded.
async function zoteroResult<Input, Outcome extends string>(
  schema: z.ZodType<Input>,
  raw: unknown,
  run: (user: UserId, input: Input) => Promise<Outcome>,
  messages: Record<NoInfer<Outcome>, string | undefined>,
): Promise<ZoteroResult> {
  const { id: user } = await requireUser();
  const input = schema.parse(raw);
  return await refuseAppError(
    async (): Promise<ZoteroResult> => {
      const message = messages[await run(user, input)];
      if (message !== undefined) {
        return { ok: false, message };
      }
      return { ok: true };
    },
    (message) => ({ ok: false, message }),
  );
}

// Syncs the owner's Zotero List passage with its collection.
async function syncZoteroPassageAction(
  questId: string,
  listId: string,
): Promise<ZoteroResult> {
  return await zoteroResult(
    PASSAGE_ARGUMENTS,
    { questId, listId },
    (user, where) => syncZoteroPassage(user, where.questId, where.listId),
    {
      ...ZOTERO_COPY.problems,
      synced: undefined,
      missing: ZOTERO_COPY.settings.unavailable,
    },
  );
}

// Saves a reference's checkmark, Burial or position in its list.
async function changeZoteroReferenceAction(
  questId: string,
  listId: string,
  change: ReferenceChange,
): Promise<ZoteroResult> {
  return await zoteroResult(
    REFERENCE_CHANGE_ARGUMENTS,
    { questId, listId, change },
    async (user, { change: edit, ...place }) => {
      const where = { ...place, referenceId: edit.id };
      if (edit.kind === "mark") {
        return editZoteroReference(user, where, { checked: edit.checked });
      }
      let outcome: Awaited<ReturnType<typeof editZoteroReference>>;
      if (edit.kind === "move") {
        outcome = await moveZoteroReference(user, where, edit.before);
      } else {
        outcome = await editZoteroReference(user, where, {
          buried: edit.buried,
        });
      }
      if (outcome === "missing") {
        return "reference-gone";
      }
      return outcome;
    },
    {
      saved: undefined,
      unchanged: undefined,
      missing: ZOTERO_COPY.settings.unavailable,
      "reference-gone": ZOTERO_COPY.list.referenceGone,
      closed: ZOTERO_COPY.list.marksClosed,
    },
  );
}

// Removes the owner's Zotero List passage, then opens the quest.
async function removeZoteroPassageAction(
  questId: string,
  listId: string,
): Promise<ZoteroResult> {
  const result = await zoteroResult(
    PASSAGE_ARGUMENTS,
    { questId, listId },
    (user, where) => removeZoteroPassage(user, where.questId, where.listId),
    { removed: undefined, missing: ZOTERO_COPY.settings.unavailable },
  );
  if (!result.ok) {
    return result;
  }
  return redirect(grimoirePath(GRIMOIRE_ID.parse(questId)));
}

export {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
};
