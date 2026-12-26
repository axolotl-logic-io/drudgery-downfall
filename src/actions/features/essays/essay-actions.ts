"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { essayWrite } from "@/actions/features/essays/essay-write.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  nameReason,
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import {
  type NoteAnswer,
  REMOVED_NOTE,
} from "@/domain/features/essays/essay-note.ts";
import type { SavedOutline } from "@/domain/features/essays/essay-outline.ts";
import { OUTLINE_CHANGE } from "@/domain/features/essays/outline.ts";
import {
  PARAGRAPH_WRITE,
  type ParagraphAnswer,
} from "@/domain/features/essays/paragraph.ts";
import { NOTE_TEXT } from "@/domain/features/notes/plain-note.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";
import {
  addEssayNote,
  editEssayNote,
  removeEssayNote,
  restoreEssayNote,
} from "@/server/features/essays/essay-note-writes.ts";
import {
  changeOutline,
  removeEssay,
} from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { systemNow } from "@/util/shared/clock.ts";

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

function outlineProblem(
  t: Translate,
  { issues: [issue] }: z.ZodError,
): { readonly text: string; readonly reason: ActionReason } {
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

async function changeOutlineAction(
  request: unknown,
): Promise<ActionResult<SavedOutline>> {
  const t = await getTranslations();
  return await essayWrite(request, {
    action: "essay.change-outline",
    isAutosave: false,
    schema: OUTLINE_REQUEST,
    invalid: (error: z.ZodError) => outlineProblem(t, error),
    failed: t("essay.failed"),
    run: async (
      user: UserId,
      input: z.infer<typeof OUTLINE_REQUEST>,
      record: ActionRecord,
    ): Promise<ActionResult<SavedOutline>> => {
      const result = await changeOutline(user, input, input.change);
      if (result.kind === "saved") {
        return result;
      }
      record.refused(OUTLINE_REASONS[result.kind]);
      return { kind: "problem", text: t(OUTLINE_PROBLEMS[result.kind]) };
    },
  });
}

async function removeEssayAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("essay.remove", async (record): Promise<ActionResult> => {
        record.at(requestedPlace(request));
        const address = ADDRESS.safeParse(request).data;
        if (address === undefined) {
          await recordRefusedInput(record, "invalid-input");
          return { kind: "problem", text: t("essay.essayUnavailable") };
        }
        const user = await requireUser();
        record.by(user.id);
        if ((await removeEssay(user.id, address)) === "missing") {
          record.refused("missing");
          return { kind: "problem", text: t("essay.essayUnavailable") };
        }
        record.saved();
        return redirect(grimoirePath(address.grimoireId));
      }),
    (text) => ({ kind: "problem", text }),
    t("passages.removeFailed"),
  );
}

async function saveParagraphAction(request: unknown): Promise<ParagraphAnswer> {
  const t = await getTranslations();
  const receivedAt = systemNow();
  return await essayWrite(request, {
    action: "essay.save-paragraph",
    isAutosave: true,
    schema: PARAGRAPH_REQUEST,
    invalid: () => ({
      text: t("essay.paragraphFailed"),
      reason: "invalid-input",
    }),
    failed: t("essay.paragraphFailed"),
    run: async (
      user: UserId,
      input: z.infer<typeof PARAGRAPH_REQUEST>,
      record: ActionRecord,
    ): Promise<ParagraphAnswer> => {
      const result = await saveParagraph(user, input, input.change, receivedAt);
      if (result.kind !== "saved") {
        record.refused(PARAGRAPH_REASONS[result.kind]);
      }
      return result;
    },
  });
}

async function saveNote(
  t: Translate,
  user: UserId,
  input: NoteRequest,
  record: ActionRecord,
): Promise<NoteAnswer> {
  if ("undo" in input) {
    if ((await restoreEssayNote(user, input, input.undo)) === "missing") {
      record.refused("missing");
      return { kind: "problem", text: t("essay.notes.restoreFailed") };
    }
    return { kind: "saved" };
  }
  const { id, opened, text } = input;
  if (id === undefined) {
    if ((await addEssayNote(user, input, text)) === "missing") {
      record.refused("missing");
      return { kind: "problem", text: t("essay.essayUnavailable") };
    }
    return { kind: "saved" };
  }
  if (opened === undefined) {
    const undo = await removeEssayNote(user, input, id);
    if (undo === "missing") {
      record.refused("missing");
      return { kind: "problem", text: t("essay.notes.unavailable") };
    }
    return { kind: "saved", undo };
  }
  const result = await editEssayNote(user, input, { id, opened, text });
  if (result === "saved") {
    return { kind: "saved" };
  }
  if (result === "missing") {
    record.refused("missing");
    return { kind: "problem", text: t("essay.notes.unavailable") };
  }
  record.refused("outdated");
  return {
    kind: "problem",
    text: t("essay.notes.changed"),
    latest: result.latest,
  };
}

async function saveEssayNoteAction(request: unknown): Promise<NoteAnswer> {
  const t = await getTranslations();
  return await essayWrite(request, {
    action: "essay.save-note",
    isAutosave: true,
    schema: NOTE_REQUEST,
    invalid: () => ({
      text: t("essay.notes.problem", { max: NOTE_MAX }),
      reason: TYPED_NOTE.safeParse(request).success
        ? "invalid-text"
        : "invalid-input",
    }),
    failed: t("essay.notes.changeFailed"),
    run: (
      user: UserId,
      input: NoteRequest,
      record: ActionRecord,
    ): Promise<NoteAnswer> => saveNote(t, user, input, record),
  });
}

export {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
};
