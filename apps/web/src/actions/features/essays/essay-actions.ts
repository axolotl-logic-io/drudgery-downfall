"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { OutlineResult } from "@/domain/features/essays/essay-outline.ts";
import { OUTLINE_CHANGE } from "@/domain/features/essays/outline.ts";
import {
  PARAGRAPH_WRITE,
  type ParagraphResult,
} from "@/domain/features/essays/paragraph.ts";
import type { NoteSaveResult } from "@/domain/features/notes/plain-note.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { saveEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import {
  changeOutline,
  removeEssay,
} from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { tidyNote } from "@/shared/text/notes/plain-note.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ADDRESS = z.object({ questId: GRIMOIRE_ID, essayId: PASSAGE_ID });
const REQUEST = ADDRESS.extend({ change: OUTLINE_CHANGE });
const NOTE_WRITE = ADDRESS.extend({
  id: z.uuid().optional(),
  text: z.string().transform(tidyNote).pipe(z.string().max(NOTE_MAX)),
});

async function changeOutlineAction(
  request: unknown,
): Promise<OutlineResult | { readonly kind: "invalid" }> {
  const user = await requireUser();
  const input = REQUEST.safeParse(request).data;
  if (input === undefined) {
    return { kind: "invalid" };
  }
  return changeOutline(user.id, input, input.change);
}

async function removeEssayAction(request: unknown): Promise<string> {
  const user = await requireUser();
  const address = ADDRESS.safeParse(request).data;
  if (address === undefined) {
    return ESSAY_COPY.unavailable;
  }
  return await refuseAppError(
    async (): Promise<string> => {
      if ((await removeEssay(user.id, address)) === "missing") {
        return ESSAY_COPY.unavailable;
      }
      return redirect(grimoirePath(address.questId));
    },
    (message) => message,
  );
}

async function saveParagraphAction(request: unknown): Promise<ParagraphResult> {
  const receivedAt = new Date();
  const user = await requireUser();
  const input = ADDRESS.extend({ change: PARAGRAPH_WRITE }).safeParse(
    request,
  ).data;
  if (input === undefined) {
    return { kind: "invalid" };
  }
  return saveParagraph(user.id, input, input.change, receivedAt);
}

// Adds, edits or, with empty text, deletes one of the essay's notes.
async function saveEssayNoteAction(request: unknown): Promise<NoteSaveResult> {
  const user = await requireUser();
  const input = NOTE_WRITE.safeParse(request).data;
  if (input === undefined || (input.id === undefined && input.text === "")) {
    return { ok: false, message: ESSAY_COPY.notes.problem };
  }
  const outcome = await saveEssayNote(user.id, input, input.id, input.text);
  if (outcome === "missing") {
    return { ok: false, message: ESSAY_COPY.notes.unavailable };
  }
  return { ok: true };
}

export {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
};
