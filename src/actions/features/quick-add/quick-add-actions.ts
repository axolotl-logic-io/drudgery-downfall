"use server";

import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { TASK_REASONS } from "@/actions/features/passages/task-reasons.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userAction,
} from "@/actions/shared/user-action.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import {
  QUICK_ADD_REQUEST,
  type QuickAddGoals,
  type QuickAddRequest,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGoals } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

// This only reads, so it isn't one of the recorded actions.
async function listQuickAddGoalsAction(): Promise<ActionResult<QuickAddGoals>> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult<QuickAddGoals>> => {
      const user = await requireUser();
      const goals = await readActiveGoals(user.id);
      return {
        kind: "saved",
        goals: goals.map(({ id, name, sharing, passages, labels }) => ({
          id,
          name,
          sharing,
          passages,
          labels,
        })),
      };
    },
    (text) => ({ kind: "problem", text }),
    t("quickAdd.loadFailed"),
  );
}

async function saveQuickAdd(
  { t, user, refuse }: UserActionContext,
  { goalId, passageId, ...task }: QuickAddRequest,
): Promise<ActionResult<SavedPassageChange>> {
  const written = await writePassageContents(user.id, goalId, passageId, {
    kind: "quick-add",
    ...task,
  });
  if (written.kind === "saved") {
    return savedPassageChange({ goalId, passageId }, written.version);
  }
  const reason = TASK_REASONS[written.kind];
  if (written.kind === "duplicate") {
    const { text, checkedOff } = written;
    return refuse(
      reason,
      t("goalOverview.adder.already", { text, checkedOff: String(checkedOff) }),
    );
  }
  if (written.kind === "inactive") {
    return refuse(reason, t("passages.changeProblems.inactive"));
  }
  return refuse(reason, t("quickAdd.collectionUnavailable"));
}

function invalidQuickAdd(t: Translate, { issues: [issue] }: z.ZodError): InvalidInput {
  if (issue?.path[0] === "text") {
    return {
      text: t("quickAdd.problem", { problem: issue.message, max: TASK_LINE_MAX }),
      reason: "invalid-text",
    };
  }
  return { text: t("quickAdd.chooseCollection"), reason: "invalid-input" };
}

const saveQuickAddAction: UserAction<
  QuickAddRequest,
  ActionResult<SavedPassageChange>
> = userAction(
  {
    name: "task.quick-add",
    schema: QUICK_ADD_REQUEST,
    failed: "quickAdd.failed",
    invalid: invalidQuickAdd,
  },
  saveQuickAdd,
);

export { listQuickAddGoalsAction, saveQuickAddAction };
