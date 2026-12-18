"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/current-user.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import {
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  type PassageId,
} from "@/shared/domain/passages/passage.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";

interface PassageFormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
  readonly saved?: boolean;
  readonly listId?: PassageId;
}

const PASSAGE_FORM = NAMED_PASSAGE_SETTINGS.extend({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID.optional(),
  destination: GRIMOIRE_ID.optional(),
});

async function savePassageAction(
  _previous: PassageFormState,
  form: FormData,
): Promise<PassageFormState> {
  const user = await requireUser();
  const draft: Record<string, string> = {};
  for (const [key, value] of form) {
    if (typeof value === "string") {
      draft[key] = value;
    }
  }
  const input = PASSAGE_FORM.safeParse(draft);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue === undefined) {
      return { draft, error: PASSAGES_COPY.unavailable };
    }
    if (issue.path[0] === "wordGoal") {
      return { draft, error: ESSAY_COPY.invalidWordGoal };
    }
    return { draft, error: `${issue.path.join(".")} — ${issue.message}` };
  }
  try {
    const { questId, listId, destination, ...settings } = input.data;
    const list = await savePassage(user.id, questId, settings, {
      listId,
      destination,
    });
    if (list === undefined) {
      return { draft, error: PASSAGES_COPY.unavailable };
    }
    if (list === "invalid-text") {
      return { draft, error: PASSAGES_COPY.typeTooLong };
    }
    if ("kind" in list) {
      return { draft, error: PASSAGES_COPY.nameTaken(list) };
    }
    if (destination !== undefined && destination !== questId) {
      redirect(grimoirePath(destination, list.id));
    }
    if (list.type === "essay" && listId === undefined) {
      return { saved: true, listId: list.id };
    }
    return { saved: true };
  } catch (error) {
    if (error instanceof AppError) {
      return { draft, error: error.message };
    }
    throw error;
  }
}

export { savePassageAction };
