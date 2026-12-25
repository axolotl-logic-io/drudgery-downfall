"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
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
import type {
  ActionProblem,
  ActionResult,
} from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  currentUser,
  requireUser,
} from "@/server/features/accounts/current-user.ts";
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

const ADDRESS = z.object({ grimoireId: GRIMOIRE_ID, essayId: PASSAGE_ID });
const OUTLINE_REQUEST = ADDRESS.extend({ change: OUTLINE_CHANGE });
const PARAGRAPH_REQUEST = ADDRESS.extend({ change: PARAGRAPH_WRITE });
const NOTE_REQUEST = z.union([
  ADDRESS.extend({ undo: REMOVED_NOTE }),
  ADDRESS.extend({
    id: z.guid().toLowerCase().optional(),
    opened: z.string().optional(),
    text: NOTE_TEXT,
  }).refine(({ id, opened, text }) => {
    const isRemoval = id !== undefined && opened === undefined;
    return isRemoval ? text === "" : text !== "";
  }),
]);

// Being signed out answers here instead of redirecting, which would lose
// unsaved text.
async function essayWrite<Input, Result>(
  schema: z.ZodType<Input>,
  request: unknown,
  {
    invalid,
    failed,
  }: {
    readonly invalid: (error: z.ZodError) => string;
    readonly failed: string;
  },
  run: (user: UserId, input: Input) => Promise<Result>,
): Promise<Result | ActionProblem> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<Result | ActionProblem> => {
      const user = await currentUser();
      if (user === undefined) {
        return { kind: "problem", text: t("essay.signedOut") };
      }
      const input = schema.safeParse(request);
      if (!input.success) {
        return { kind: "problem", text: invalid(input.error) };
      }
      return await run(user.id, input.data);
    },
    (text): ActionProblem => ({ kind: "problem", text }),
    failed,
  );
}

function outlineProblem(t: Translate, { issues: [issue] }: z.ZodError): string {
  if (issue?.path.at(-1) === "name") {
    return t("essay.sectionNameProblem", {
      problem: issue.message,
      max: PASSAGE_WORD_MAX,
    });
  }
  return t("essay.failed");
}

async function changeOutlineAction(
  request: unknown,
): Promise<ActionResult<SavedOutline>> {
  const t = await getTranslations();
  return await essayWrite(
    OUTLINE_REQUEST,
    request,
    {
      invalid: (error: z.ZodError): string => outlineProblem(t, error),
      failed: t("essay.failed"),
    },
    async (user, input): Promise<ActionResult<SavedOutline>> => {
      const result = await changeOutline(user, input, input.change);
      if (result.kind === "saved") {
        return result;
      }
      return { kind: "problem", text: t(OUTLINE_PROBLEMS[result.kind]) };
    },
  );
}

async function removeEssayAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const address = ADDRESS.safeParse(request).data;
  if (address === undefined) {
    return { kind: "problem", text: t("essay.essayUnavailable") };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      if ((await removeEssay(user.id, address)) === "missing") {
        return { kind: "problem", text: t("essay.essayUnavailable") };
      }
      return redirect(grimoirePath(address.grimoireId));
    },
    (text) => ({ kind: "problem", text }),
    t("passages.removeFailed"),
  );
}

async function saveParagraphAction(request: unknown): Promise<ParagraphAnswer> {
  const t = await getTranslations();
  const receivedAt = systemNow();
  return await essayWrite(
    PARAGRAPH_REQUEST,
    request,
    {
      invalid: () => t("essay.paragraphFailed"),
      failed: t("essay.paragraphFailed"),
    },
    (user, input) => saveParagraph(user, input, input.change, receivedAt),
  );
}

async function saveEssayNoteAction(request: unknown): Promise<NoteAnswer> {
  const t = await getTranslations();
  return await essayWrite(
    NOTE_REQUEST,
    request,
    {
      invalid: () => t("essay.notes.problem", { max: NOTE_MAX }),
      failed: t("essay.notes.changeFailed"),
    },
    async (user, input): Promise<NoteAnswer> => {
      if ("undo" in input) {
        if ((await restoreEssayNote(user, input, input.undo)) === "missing") {
          return { kind: "problem", text: t("essay.notes.restoreFailed") };
        }
        return { kind: "saved" };
      }
      const { id, opened, text } = input;
      if (id === undefined) {
        if ((await addEssayNote(user, input, text)) === "missing") {
          return { kind: "problem", text: t("essay.essayUnavailable") };
        }
        return { kind: "saved" };
      }
      if (opened === undefined) {
        const undo = await removeEssayNote(user, input, id);
        if (undo === "missing") {
          return { kind: "problem", text: t("essay.notes.unavailable") };
        }
        return { kind: "saved", undo };
      }
      const result = await editEssayNote(user, input, { id, opened, text });
      if (result === "saved") {
        return { kind: "saved" };
      }
      if (result === "missing") {
        return { kind: "problem", text: t("essay.notes.unavailable") };
      }
      return {
        kind: "problem",
        text: t("essay.notes.changed"),
        latest: result.latest,
      };
    },
  );
}

export {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
};
