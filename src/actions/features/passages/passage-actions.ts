"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";
import { nameTaken, passageNameProblem } from "@/actions/features/passages/passage-name-problem.ts";
import { draftOf } from "@/actions/shared/form-draft.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import {
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  type SavedPassage,
} from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/shared/constants/essays.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const PASSAGE_FORM = NAMED_PASSAGE_SETTINGS.extend({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID.optional(),
  destination: GRIMOIRE_ID.optional(),
});

function passageAction({
  grimoireId,
  passageId,
  destination,
}: Partial<Record<string, string>>): ActionName {
  if (passageId === undefined) {
    return "passage.create";
  }
  if (destination === undefined || destination === grimoireId) {
    return "passage.change";
  }
  return "passage.move";
}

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
  { grimoireId, passageId, destination, ...settings }: z.infer<typeof PASSAGE_FORM>,
): Promise<ActionResult<SavedPassage>> {
  const outcome = await savePassage(user.id, grimoireId, settings, { passageId, destination });
  switch (outcome.kind) {
    case "saved":
      break;
    case "name-taken":
      return refuse("name-taken", nameTaken(t, outcome), "name");
    case "missing":
      return refuse("missing", t("passages.unavailable"));
    default:
      return refuse(
        outcome.kind === "invalid" ? "invalid-input" : outcome.kind,
        t(`passages.changeProblems.${outcome.kind}`),
      );
  }
  const { passage } = outcome;
  record.saved();
  record.at({ passageId: passage.id });
  if (destination !== undefined && destination !== grimoireId) {
    redirect(grimoirePath(destination, passage.id));
  }
  if (passage.type === "essay" && passageId === undefined) {
    return { kind: "saved", passageId: passage.id };
  }
  return { kind: "saved" };
}

async function savePassageAction(form: FormData): Promise<ActionResult<SavedPassage>> {
  const name = passageAction(draftOf(form));
  const failed =
    name === "passage.create" ? "grimoireOverview.newPassage.failed" : "passages.saveFailed";
  const save: UserAction<FormData, ActionResult<SavedPassage>> = userFormAction(
    { name, schema: PASSAGE_FORM, failed, invalid: invalidForm },
    saveForm,
  );
  return await save(form);
}

export { savePassageAction };
