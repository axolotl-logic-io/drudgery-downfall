"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/constants/features/essays/essays.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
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
  const t = await getTranslations();
  const draft = draftOf(form);
  const input = PASSAGE_FORM.safeParse(draft);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "name") {
      return {
        kind: "name-problem",
        draft,
        nameProblem: t("passages.nameProblem", {
          problem: issue.message,
          max: PASSAGE_WORD_MAX,
        }),
      };
    }
    if (issue?.path[0] === "wordGoal") {
      return {
        kind: "problem",
        draft,
        error: t("essay.invalidWordGoal", { max: ESSAY_WORD_GOAL_MAX }),
      };
    }
    return {
      kind: "problem",
      draft,
      error: t("passages.changeProblems.invalid"),
    };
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
            nameProblem: t("passages.nameTaken", {
              grimoire: outcome.grimoireName,
              passage: outcome.passageName.trim(),
            }),
          };
        case "missing":
          return { kind: "problem", draft, error: t("passages.unavailable") };
        default:
          return {
            kind: "problem",
            draft,
            error: t(`passages.changeProblems.${outcome.kind}`),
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
      ? t("grimoireOverview.newPassage.failed")
      : t("passages.saveFailed"),
  );
}

export { savePassageAction };
