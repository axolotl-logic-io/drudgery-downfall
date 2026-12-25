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
  // What is wrong with the name, for its own field.
  readonly nameProblem?: string;
  readonly saved?: true;
  readonly passageId?: PassageId;
}

const PASSAGE_FORM = NAMED_PASSAGE_SETTINGS.extend({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID.optional(),
  destination: GRIMOIRE_ID.optional(),
});

async function savePassageAction(form: FormData): Promise<PassageFormState> {
  const user = await requireUser();
  const draft = draftOf(form);
  const input = PASSAGE_FORM.safeParse(draft);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "name") {
      return { draft, nameProblem: PASSAGES_COPY.nameProblem(issue.message) };
    }
    if (issue?.path[0] === "wordGoal") {
      return { draft, error: ESSAY_COPY.invalidWordGoal };
    }
    return { draft, error: PASSAGES_COPY.invalidChange };
  }
  return await refuseAppError(
    async (): Promise<PassageFormState> => {
      const { grimoireId, passageId, destination, ...settings } = input.data;
      const passage = await savePassage(user.id, grimoireId, settings, {
        passageId,
        destination,
      });
      if (passage === "missing") {
        return { draft, error: PASSAGES_COPY.unavailable };
      }
      if (passage === "inactive" || passage === "invalid") {
        return { draft, error: PASSAGES_COPY.changeProblems[passage] };
      }
      if ("kind" in passage) {
        return { draft, nameProblem: PASSAGES_COPY.nameTaken(passage) };
      }
      if (destination !== undefined && destination !== grimoireId) {
        redirect(grimoirePath(destination, passage.id));
      }
      if (passage.type === "essay" && passageId === undefined) {
        return { saved: true, passageId: passage.id };
      }
      return { saved: true };
    },
    (error) => ({ draft, error }),
  );
}

export { savePassageAction };
