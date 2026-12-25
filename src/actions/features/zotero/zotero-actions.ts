"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  REFERENCE_CHANGE,
  type ReferenceChange,
} from "@/domain/features/zotero/zotero.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import {
  editZoteroReference,
  moveZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const PASSAGE_ARGUMENTS = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
});

const REFERENCE_CHANGE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  change: REFERENCE_CHANGE,
});

// Validates the button's input and translates each write's outcome into
// feedback. An undefined message means the action succeeded. Input that no
// button sends answers as a passage that is gone does. "failed" is the message
// of a failed query.
async function zoteroResult<Input, Outcome extends string>(
  schema: z.ZodType<Input>,
  raw: unknown,
  run: (user: UserId, input: Input) => Promise<Outcome>,
  messages: Record<NoInfer<Outcome>, string | undefined> & {
    readonly failed: string;
  },
): Promise<ActionResult> {
  const input = schema.safeParse(raw);
  if (!input.success) {
    return { kind: "problem", text: ZOTERO_COPY.settings.unavailable };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const { id: user } = await requireUser();
      const message = messages[await run(user, input.data)];
      if (message !== undefined) {
        return { kind: "problem", text: message };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    messages.failed,
  );
}

// Syncs the owner's Zotero List passage with its collection.
async function syncZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  return await zoteroResult(
    PASSAGE_ARGUMENTS,
    { grimoireId, passageId },
    (user, where) => syncZoteroPassage(user, where.grimoireId, where.passageId),
    {
      ...ZOTERO_COPY.problems,
      failed: ZOTERO_COPY.problems["site-fault"],
      synced: undefined,
      "already-syncing": ZOTERO_COPY.list.alreadySyncing,
      missing: ZOTERO_COPY.settings.unavailable,
    },
  );
}

// Saves a reference's checkmark, Burial or position in its passage.
async function changeZoteroReferenceAction(
  grimoireId: string,
  passageId: string,
  change: ReferenceChange,
): Promise<ActionResult> {
  return await zoteroResult(
    REFERENCE_CHANGE_ARGUMENTS,
    { grimoireId, passageId, change },
    (user, { change: edit, ...place }) => {
      const where = { ...place, referenceId: edit.id };
      if (edit.kind === "mark") {
        return editZoteroReference(user, where, { checked: edit.checked });
      }
      if (edit.kind === "move") {
        return moveZoteroReference(user, where, edit.before);
      }
      return editZoteroReference(user, where, { buried: edit.buried });
    },
    {
      saved: undefined,
      unchanged: undefined,
      missing: ZOTERO_COPY.list.referenceGone,
      closed: ZOTERO_COPY.list.marksClosed,
      failed: ZOTERO_COPY.list.changeFailed,
    },
  );
}

// Removes the owner's Zotero List passage, then opens the grimoire.
async function removeZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  const result = await zoteroResult(
    PASSAGE_ARGUMENTS,
    { grimoireId, passageId },
    (user, where) =>
      removeZoteroPassage(user, where.grimoireId, where.passageId),
    {
      removed: undefined,
      missing: ZOTERO_COPY.settings.unavailable,
      failed: PASSAGES_COPY.removeFailed,
    },
  );
  if (result.kind === "problem") {
    return result;
  }
  return redirect(grimoirePath(GRIMOIRE_ID.parse(grimoireId)));
}

export {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
};
