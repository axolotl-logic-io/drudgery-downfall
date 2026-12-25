"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  type NoteAnswer,
  REMOVED_NOTE,
} from "@/domain/features/essays/essay-note.ts";
import type {
  OutlineResult,
  SavedOutline,
} from "@/domain/features/essays/essay-outline.ts";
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

const NOTES: typeof ESSAY_COPY.notes = ESSAY_COPY.notes;

const OUTLINE_PROBLEMS: Readonly<
  Record<Exclude<OutlineResult["kind"], "saved">, string>
> = {
  missing: ESSAY_COPY.nodeUnavailable,
  destination: ESSAY_COPY.destinationMissing,
  cycle: ESSAY_COPY.cycle,
};

const ADDRESS = z.object({ grimoireId: GRIMOIRE_ID, essayId: PASSAGE_ID });
const OUTLINE_REQUEST = ADDRESS.extend({ change: OUTLINE_CHANGE });
const PARAGRAPH_REQUEST = ADDRESS.extend({ change: PARAGRAPH_WRITE });
const NOTE_REQUEST = z.union([
  ADDRESS.extend({ undo: REMOVED_NOTE }),
  ADDRESS.extend({
    id: z.guid().toLowerCase().optional(),
    // The text that an edit replaces, as the user saw it.
    opened: z.string().optional(),
    text: NOTE_TEXT,
  }).refine(({ id, opened, text }) => {
    // Only a removal has no text, and it doesn't say what the user saw.
    const isRemoval = id !== undefined && opened === undefined;
    return isRemoval ? text === "" : text !== "";
  }),
]);

// Runs a change to an essay. Being signed out answers here instead of
// opening the sign-in page, because the page may hold text that isn't saved,
// and leaving the page would lose it.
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
  return await refuseAppError(
    async (): Promise<Result | ActionProblem> => {
      const user = await currentUser();
      if (user === undefined) {
        return { kind: "problem", text: ESSAY_COPY.signedOut };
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

// The name of a section is the only part of a change that the user types.
function outlineProblem({ issues: [issue] }: z.ZodError): string {
  if (issue?.path.at(-1) === "name") {
    return ESSAY_COPY.sectionNameProblem(issue.message);
  }
  return ESSAY_COPY.failed;
}

async function changeOutlineAction(
  request: unknown,
): Promise<ActionResult<SavedOutline>> {
  return await essayWrite(
    OUTLINE_REQUEST,
    request,
    { invalid: outlineProblem, failed: ESSAY_COPY.failed },
    async (user, input): Promise<ActionResult<SavedOutline>> => {
      const result = await changeOutline(user, input, input.change);
      if (result.kind === "saved") {
        return result;
      }
      return { kind: "problem", text: OUTLINE_PROBLEMS[result.kind] };
    },
  );
}

async function removeEssayAction(request: unknown): Promise<ActionResult> {
  const address = ADDRESS.safeParse(request).data;
  if (address === undefined) {
    return { kind: "problem", text: ESSAY_COPY.essayUnavailable };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      if ((await removeEssay(user.id, address)) === "missing") {
        return { kind: "problem", text: ESSAY_COPY.essayUnavailable };
      }
      return redirect(grimoirePath(address.grimoireId));
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.removeFailed,
  );
}

async function saveParagraphAction(request: unknown): Promise<ParagraphAnswer> {
  // The moment the save arrives decides its day and its sprint, so it is
  // read before anything here waits, by the app server's own clock.
  const receivedAt = systemNow();
  return await essayWrite(
    PARAGRAPH_REQUEST,
    request,
    {
      invalid: () => ESSAY_COPY.paragraphFailed,
      failed: ESSAY_COPY.paragraphFailed,
    },
    (user, input) => saveParagraph(user, input, input.change, receivedAt),
  );
}

// Adds, edits or, with empty text, removes one of the essay's notes, or puts
// back a removed one, given the undo that its removal answered.
async function saveEssayNoteAction(request: unknown): Promise<NoteAnswer> {
  return await essayWrite(
    NOTE_REQUEST,
    request,
    { invalid: () => NOTES.problem, failed: NOTES.changeFailed },
    async (user, input): Promise<NoteAnswer> => {
      if ("undo" in input) {
        if ((await restoreEssayNote(user, input, input.undo)) === "missing") {
          return { kind: "problem", text: NOTES.restoreFailed };
        }
        return { kind: "saved" };
      }
      const { id, opened, text } = input;
      if (id === undefined) {
        if ((await addEssayNote(user, input, text)) === "missing") {
          return { kind: "problem", text: ESSAY_COPY.essayUnavailable };
        }
        return { kind: "saved" };
      }
      if (opened === undefined) {
        const undo = await removeEssayNote(user, input, id);
        if (undo === "missing") {
          return { kind: "problem", text: NOTES.unavailable };
        }
        return { kind: "saved", undo };
      }
      const result = await editEssayNote(user, input, { id, opened, text });
      if (result === "saved") {
        return { kind: "saved" };
      }
      if (result === "missing") {
        return { kind: "problem", text: NOTES.unavailable };
      }
      return { kind: "problem", text: NOTES.changed, latest: result.latest };
    },
  );
}

export {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
};
