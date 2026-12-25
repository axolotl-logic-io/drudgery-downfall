"use server";

import { redirect } from "next/navigation";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  type PassageFormResult,
} from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const PASSAGE_FORM = NAMED_PASSAGE_SETTINGS.extend({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID.optional(),
  destination: GRIMOIRE_ID.optional(),
});

async function savePassageAction(form: FormData): Promise<PassageFormResult> {
  const draft = draftOf(form);
  const input = PASSAGE_FORM.safeParse(draft);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "name") {
      return {
        kind: "name-problem",
        draft,
        nameProblem: PASSAGES_COPY.nameProblem(issue.message),
      };
    }
    if (issue?.path[0] === "wordGoal") {
      return { kind: "problem", draft, error: ESSAY_COPY.invalidWordGoal };
    }
    return { kind: "problem", draft, error: PASSAGES_COPY.invalidChange };
  }
  return await refuseAppError(
    async (): Promise<PassageFormResult> => {
      const user = await requireUser();
      const { grimoireId, passageId, destination, ...settings } = input.data;
      const outcome = await savePassage(user.id, grimoireId, settings, {
        passageId,
        destination,
      });
      switch (outcome.kind) {
        case "saved":
          break;
        case "name-taken":
          return {
            kind: "name-problem",
            draft,
            nameProblem: PASSAGES_COPY.nameTaken(outcome),
          };
        case "missing":
          return { kind: "problem", draft, error: PASSAGES_COPY.unavailable };
        default:
          return {
            kind: "problem",
            draft,
            error: PASSAGES_COPY.changeProblems[outcome.kind],
          };
      }
      const { passage } = outcome;
      if (destination !== undefined && destination !== grimoireId) {
        redirect(grimoirePath(destination, passage.id));
      }
      if (passage.type === "essay" && passageId === undefined) {
        return { kind: "saved", passageId: passage.id };
      }
      return { kind: "saved" };
    },
    (error) => ({ kind: "problem", draft, error }),
    input.data.passageId === undefined
      ? GRIMOIRE_OVERVIEW_COPY.newPassage.failed
      : PASSAGES_COPY.saveFailed,
  );
}

export { savePassageAction };
