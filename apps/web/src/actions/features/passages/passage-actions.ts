"use server";

import { redirect } from "next/navigation";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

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
  const draft = draftOf(form);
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
  return await refuseAppError(
    async (): Promise<PassageFormState> => {
      const { questId, listId, destination, ...settings } = input.data;
      const list = await savePassage(user.id, questId, settings, {
        listId,
        destination,
      });
      if (list === undefined) {
        return { draft, error: PASSAGES_COPY.unavailable };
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
    },
    (error) => ({ draft, error }),
  );
}

export { savePassageAction };
