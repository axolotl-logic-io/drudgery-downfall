"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { nameReason } from "@/actions/shared/requested-action.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userAction,
} from "@/actions/shared/user-action.ts";
import { type NoteAnswer, REMOVED_NOTE } from "@/domain/features/essays/essay-note.ts";
import type { SavedOutline } from "@/domain/features/essays/essay-outline.ts";
import { OUTLINE_CHANGE } from "@/domain/features/essays/outline.ts";
import { PARAGRAPH_WRITE, type ParagraphAnswer } from "@/domain/features/essays/paragraph.ts";
import { NOTE_TEXT } from "@/domain/features/notes/plain-note.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  addEssayNote,
  editEssayNote,
  removeEssayNote,
  restoreEssayNote,
} from "@/server/features/essays/essay-note-writes.ts";
import { changeOutline, removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { NOTE_MAX } from "@/shared/constants/notes.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const OUTLINE_PROBLEMS = {
  missing: "essay.nodeUnavailable",
  destination: "essay.destinationMissing",
  cycle: "essay.cycle",
} as const;

const OUTLINE_REASONS = {
  missing: "missing",
  destination: "missing",
  cycle: "invalid-input",
} as const;

const PARAGRAPH_REASONS = {
  conflict: "outdated",
  missing: "missing",
  invalid: "invalid-text",
  "reference-unavailable": "unavailable",
} as const;

const ADDRESS = z.object({ grimoireId: GRIMOIRE_ID, essayId: PASSAGE_ID });
const OUTLINE_REQUEST = ADDRESS.extend({ change: OUTLINE_CHANGE });
const PARAGRAPH_REQUEST = ADDRESS.extend({ change: PARAGRAPH_WRITE });
const TYPED_NOTE = ADDRESS.extend({
  id: z.guid().toLowerCase().optional(),
  opened: z.string().optional(),
  text: z.string(),
});
const NOTE_REQUEST = z.union([
  ADDRESS.extend({ undo: REMOVED_NOTE }),
  TYPED_NOTE.extend({ text: NOTE_TEXT }).refine(({ id, opened, text }) => {
    const isRemoval = id !== undefined && opened === undefined;
    return isRemoval ? text === "" : text !== "";
  }),
]);

type NoteRequest = z.infer<typeof NOTE_REQUEST>;

function outlineProblem(t: Translate, { issues: [issue] }: z.ZodError): InvalidInput {
  if (issue?.path.at(-1) === "name") {
    return {
      text: t("essay.sectionNameProblem", {
        problem: issue.message,
        max: PASSAGE_WORD_MAX,
      }),
      reason: nameReason(issue.message),
    };
  }
  return { text: t("essay.failed"), reason: "invalid-input" };
}

const changeOutlineAction: UserAction<
  z.infer<typeof OUTLINE_REQUEST>,
  ActionResult<SavedOutline>
> = userAction(
  {
    name: "essay.change-outline",
    schema: OUTLINE_REQUEST,
    failed: "essay.failed",
    invalid: outlineProblem,
    signedOut: "essay.signedOut",
  },
  async ({ t, user, refuse }, input) => {
    const result = await changeOutline(user.id, input, input.change);
    if (result.kind === "saved") {
      return result;
    }
    return refuse(OUTLINE_REASONS[result.kind], t(OUTLINE_PROBLEMS[result.kind]));
  },
);

const removeEssayAction: UserAction<z.infer<typeof ADDRESS>> = userAction(
  {
    name: "essay.remove",
    schema: ADDRESS,
    failed: "passages.removeFailed",
    invalid: "essay.essayUnavailable",
  },
  async ({ t, user, record, refuse }, address) => {
    if ((await removeEssay(user.id, address)).kind === "missing") {
      return refuse("missing", t("essay.essayUnavailable"));
    }
    record.saved();
    return redirect(grimoirePath(address.grimoireId));
  },
);

const saveParagraphAction: UserAction<
  z.infer<typeof PARAGRAPH_REQUEST>,
  ParagraphAnswer
> = userAction(
  {
    name: "essay.save-paragraph",
    schema: PARAGRAPH_REQUEST,
    failed: "essay.paragraphFailed",
    signedOut: "essay.signedOut",
    isCombined: true,
  },
  async ({ user, record, now }, input) => {
    const result = await saveParagraph(user.id, input, input.change, now);
    if (result.kind !== "saved") {
      record.refused(PARAGRAPH_REASONS[result.kind]);
    }
    return result;
  },
);

async function saveNote(
  { t, user, refuse }: UserActionContext,
  input: NoteRequest,
): Promise<NoteAnswer> {
  if ("undo" in input) {
    if ((await restoreEssayNote(user.id, input, input.undo)).kind === "missing") {
      return refuse("missing", t("essay.notes.restoreFailed"));
    }
    return { kind: "saved" };
  }
  const { id, opened, text } = input;
  if (id === undefined) {
    if ((await addEssayNote(user.id, input, text)).kind === "missing") {
      return refuse("missing", t("essay.essayUnavailable"));
    }
    return { kind: "saved" };
  }
  if (opened === undefined) {
    const removed = await removeEssayNote(user.id, input, id);
    if (removed.kind === "missing") {
      return refuse("missing", t("essay.notes.unavailable"));
    }
    return removed;
  }
  const result = await editEssayNote(user.id, input, { id, opened, text });
  if (result.kind === "outdated") {
    return { ...refuse("outdated", t("essay.notes.changed")), latest: result.latest };
  }
  if (result.kind === "missing") {
    return refuse("missing", t("essay.notes.unavailable"));
  }
  return { kind: "saved" };
}

const saveEssayNoteAction: UserAction<NoteRequest, NoteAnswer> = userAction(
  {
    name: "essay.save-note",
    schema: NOTE_REQUEST,
    failed: "essay.notes.changeFailed",
    invalid: (t: Translate, _error: z.ZodError, request: unknown): InvalidInput => ({
      text: t("essay.notes.problem", { max: NOTE_MAX }),
      reason: TYPED_NOTE.safeParse(request).success ? "invalid-text" : "invalid-input",
    }),
    signedOut: "essay.signedOut",
    isCombined: true,
  },
  saveNote,
);

export { changeOutlineAction, removeEssayAction, saveEssayNoteAction, saveParagraphAction };
