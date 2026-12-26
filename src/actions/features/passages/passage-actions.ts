"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  nameReason,
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/constants/features/essays/essays.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import {
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  type PassageFormResult,
} from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const PASSAGE_FORM = NAMED_PASSAGE_SETTINGS.extend({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID.optional(),
  destination: GRIMOIRE_ID.optional(),
});

type PassageDraft = Readonly<Record<string, string>>;

function passageAction({
  grimoireId,
  passageId,
  destination,
}: Partial<PassageDraft>): ActionName {
  if (passageId === undefined) {
    return "passage.create";
  }
  if (destination === undefined || destination === grimoireId) {
    return "passage.change";
  }
  return "passage.move";
}

async function refusedForm(
  t: Translate,
  record: ActionRecord,
  draft: PassageDraft,
  { issues: [issue] }: z.ZodError,
): Promise<PassageFormResult> {
  if (issue?.path[0] === "name") {
    await recordRefusedInput(record, nameReason(issue.message));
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
    await recordRefusedInput(record, "out-of-range");
    return {
      kind: "problem",
      draft,
      error: t("essay.invalidWordGoal", { max: ESSAY_WORD_GOAL_MAX }),
    };
  }
  await recordRefusedInput(record, "invalid-input");
  return {
    kind: "problem",
    draft,
    error: t("passages.changeProblems.invalid"),
  };
}

async function saveForm(
  t: Translate,
  record: ActionRecord,
  draft: PassageDraft,
): Promise<PassageFormResult> {
  record.at(requestedPlace(draft));
  const input = PASSAGE_FORM.safeParse(draft);
  if (!input.success) {
    return await refusedForm(t, record, draft, input.error);
  }
  const user = await requireUser();
  record.by(user.id);
  const { grimoireId, passageId, destination, ...settings } = input.data;
  const outcome = await savePassage(user.id, grimoireId, settings, {
    passageId,
    destination,
  });
  switch (outcome.kind) {
    case "saved":
      break;
    case "name-taken":
      record.refused("name-taken");
      return {
        kind: "name-problem",
        draft,
        nameProblem: t("passages.nameTaken", {
          grimoire: outcome.grimoireName,
          passage: outcome.passageName.trim(),
        }),
      };
    case "missing":
      record.refused("missing");
      return { kind: "problem", draft, error: t("passages.unavailable") };
    default:
      record.refused(
        outcome.kind === "invalid" ? "invalid-input" : outcome.kind,
      );
      return {
        kind: "problem",
        draft,
        error: t(`passages.changeProblems.${outcome.kind}`),
      };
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

async function savePassageAction(form: FormData): Promise<PassageFormResult> {
  const t = await getTranslations();
  const draft = draftOf(form);
  const action = passageAction(draft);
  return await refuseAppError(
    () => recordAction(action, (record) => saveForm(t, record, draft)),
    (error) => ({ kind: "problem", draft, error }),
    action === "passage.create"
      ? t("grimoireOverview.newPassage.failed")
      : t("passages.saveFailed"),
  );
}

export { savePassageAction };
