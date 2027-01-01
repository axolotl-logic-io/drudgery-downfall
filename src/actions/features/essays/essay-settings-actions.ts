"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { nameTaken, passageNameProblem } from "@/actions/features/passages/passage-name-problem.ts";
import { draftOf } from "@/actions/shared/form-draft.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import {
  ESSAY_SETTINGS,
  PASSAGE_ID,
  type SavedPassage,
} from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  addEssay,
  changeEssay,
  moveEssay,
} from "@/server/features/essays/essay-settings-writes.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/shared/constants/essays.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

const ESSAY_FORM = ESSAY_SETTINGS.extend({
  goalId: GOAL_ID,
  essayId: PASSAGE_ID.optional(),
});
const MOVE_REQUEST = z.object({ goalId: GOAL_ID, essayId: PASSAGE_ID, destination: GOAL_ID });

function invalidForm(t: Translate, error: z.ZodError): InvalidInput {
  const field = error.issues[0]?.path[0];
  if (field === "name") {
    return passageNameProblem(t, error);
  }
  if (field === "wordGoal") {
    return {
      text: t("essay.invalidWordGoal", { max: ESSAY_WORD_GOAL_MAX }),
      reason: "out-of-range",
      field: "wordGoal",
    };
  }
  return { text: t("passages.changeProblems.invalid"), reason: "invalid-input" };
}

async function saveForm(
  { t, user, record, refuse }: UserActionContext,
  { goalId, essayId, ...settings }: z.infer<typeof ESSAY_FORM>,
): Promise<ActionResult<SavedPassage>> {
  const saved = await (essayId === undefined
    ? addEssay(user.id, goalId, settings)
    : changeEssay(user.id, { goalId, essayId }, settings));
  switch (saved.kind) {
    case "name-taken":
      return refuse(saved.kind, nameTaken(t, saved), "name");
    case "missing":
      return refuse(
        saved.kind,
        t(essayId === undefined ? "goal.unavailable" : "essay.essayUnavailable"),
      );
    default:
      record.at({ passageId: saved.id });
      return { kind: "saved", ...(essayId === undefined && { passageId: saved.id }) };
  }
}

/** Makes an essay, or changes the one that the form names. */
async function saveEssayAction(form: FormData): Promise<ActionResult<SavedPassage>> {
  const { essayId } = draftOf(form);
  const isNew = essayId === undefined;
  const save: UserAction<FormData, ActionResult<SavedPassage>> = userFormAction(
    {
      name: isNew ? "essay.create" : "essay.change",
      schema: ESSAY_FORM,
      failed: isNew ? "goalOverview.newPassage.failed" : "passages.saveFailed",
      invalid: invalidForm,
    },
    saveForm,
  );
  return await save(form);
}

const moveEssayAction: UserAction<z.infer<typeof MOVE_REQUEST>> = userAction(
  {
    name: "essay.move",
    schema: MOVE_REQUEST,
    failed: "partMove.failed",
    invalid: "essay.essayUnavailable",
  },
  async ({ t, user, record, refuse }, { destination, ...address }) => {
    const moved = await moveEssay(user.id, address, destination);
    switch (moved.kind) {
      case "name-taken":
        return refuse(moved.kind, nameTaken(t, moved));
      case "missing":
        return refuse(moved.kind, t("partMove.unavailable"));
      case "unchanged":
        return refuse(moved.kind, t("passages.changeProblems.unchanged"));
      default:
        record.saved();
        return redirect(goalPath(destination, address.essayId));
    }
  },
);

export { moveEssayAction, saveEssayAction };
