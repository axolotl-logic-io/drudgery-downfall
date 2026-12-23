"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { NOTE_TEXT } from "@/domain/features/notes/plain-note.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  REFERENCE_CHANGE,
  type ReferenceChange,
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { saveZoteroNote } from "@/server/features/zotero/zotero-note-writes.ts";
import {
  discardZoteroChanges,
  removeZoteroPassage,
} from "@/server/features/zotero/zotero-passage-writes.ts";
import { moveZoteroReference } from "@/server/features/zotero/zotero-reference-moves.ts";
import {
  buryZoteroReference,
  markZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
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

const REFERENCE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  referenceId: ZOTERO_REFERENCE_ID,
});

const REFERENCE_CHANGE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  change: REFERENCE_CHANGE,
});

const NOTE_ARGUMENTS = REFERENCE_ARGUMENTS.extend({
  noteId: ZOTERO_NOTE_ID.optional(),
  text: NOTE_TEXT,
});

// Validates the button's input and translates each write's outcome into
// feedback. An undefined message means the action succeeded.
async function zoteroResult<Input, Outcome extends string>(
  schema: z.ZodType<Input>,
  raw: unknown,
  run: (user: UserId, input: Input) => Promise<Outcome>,
  messages: Record<NoInfer<Outcome>, string | undefined> & {
    readonly invalid?: string;
  },
): Promise<ZoteroResult> {
  const { id: user } = await requireUser();
  const input = schema.safeParse(raw);
  if (!input.success) {
    return {
      ok: false,
      message: messages.invalid ?? ZOTERO_COPY.settings.unavailable,
    };
  }
  return await refuseAppError(
    async (): Promise<ZoteroResult> => {
      const message = messages[await run(user, input.data)];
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
    async (user, input) => {
      const edit = input.change;
      const where = {
        questId: input.questId,
        listId: input.listId,
        referenceId: edit.id,
      };
      if (edit.kind === "mark") {
        return markZoteroReference(user, where, edit.checked);
      }
      let outcome: "saved" | "unchanged" | "missing";
      if (edit.kind === "move") {
        outcome = await moveZoteroReference(user, where, edit.before);
      } else {
        outcome = await buryZoteroReference(user, where, edit.buried);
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

// Saves the user's note on a reference, new or edited, as a note the
// list's next sync sends to Zotero.
async function saveZoteroNoteAction(
  where: {
    readonly questId: string;
    readonly listId: string;
    readonly referenceId: string;
    readonly noteId: string | undefined;
  },
  text: string,
): Promise<ZoteroResult> {
  return await zoteroResult(
    NOTE_ARGUMENTS,
    { ...where, text },
    (user, place) => saveZoteroNote(user, place, place.text),
    {
      saved: undefined,
      missing: ZOTERO_COPY.settings.unavailable,
      closed: ZOTERO_COPY.notes.closed,
      formatted: ZOTERO_COPY.notes.formatted,
      invalid: ZOTERO_COPY.notes.problem,
    },
  );
}

// Drops the waiting checkmark changes in the owner's list.
async function discardZoteroChangesAction(
  questId: string,
  listId: string,
): Promise<ZoteroResult> {
  const result = await zoteroResult(
    PASSAGE_ARGUMENTS,
    { questId, listId },
    (user, where) => discardZoteroChanges(user, where.questId, where.listId),
    { discarded: undefined, missing: ZOTERO_COPY.settings.unavailable },
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, message: ZOTERO_COPY.settings.discarded };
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
  discardZoteroChangesAction,
  removeZoteroPassageAction,
  saveZoteroNoteAction,
  syncZoteroPassageAction,
};
