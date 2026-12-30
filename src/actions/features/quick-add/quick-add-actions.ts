"use server";

import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { nameTaken } from "@/actions/features/passages/passage-name-problem.ts";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { TASK_REASONS } from "@/actions/features/passages/task-reasons.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userAction,
} from "@/actions/shared/user-action.ts";
import {
  ANY_QUICK_ADD,
  type NewPassageQuickAdd,
  QUICK_ADD_REQUEST,
  type QuickAddGrimoires,
  type QuickAddRequest,
  type SavedQuickAdd,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { addTaskToNewPassage } from "@/server/features/passages/new-passage-task.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

// This only reads, so it isn't one of the recorded actions.
async function listQuickAddGrimoiresAction(): Promise<ActionResult<QuickAddGrimoires>> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult<QuickAddGrimoires>> => {
      const user = await requireUser();
      const grimoires = await readActiveGrimoires(user.id);
      return {
        kind: "saved",
        grimoires: grimoires.map(({ id, name, sharing, passages }) => ({
          id,
          name,
          sharing,
          passages,
        })),
      };
    },
    (text) => ({ kind: "problem", text }),
    t("quickAdd.loadFailed"),
  );
}

async function saveInNewPassage(
  { t, user, record, refuse }: UserActionContext,
  request: NewPassageQuickAdd,
): Promise<ActionResult<SavedQuickAdd>> {
  const written = await addTaskToNewPassage(user.id, request);
  if (written.kind === "saved") {
    const { passage, version } = written;
    const { grimoireId } = request;
    record.at({ passageId: passage.id });
    return {
      ...savedPassageChange({ grimoireId, passageId: passage.id }, version),
      newPassage: { ...passage, type: "task" },
    };
  }
  if (written.kind === "name-taken") {
    return refuse("name-taken", nameTaken(t, written));
  }
  return refuse(written.kind, t("grimoire.unavailable"));
}

async function saveQuickAdd(
  context: UserActionContext,
  request: QuickAddRequest,
): Promise<ActionResult<SavedQuickAdd>> {
  if ("newPassage" in request) {
    return await saveInNewPassage(context, request);
  }
  const { t, user, refuse } = context;
  const { grimoireId, passageId, ...task } = request;
  const written = await writePassageContents(user.id, grimoireId, passageId, {
    kind: "quick-add",
    ...task,
  });
  if (written.kind === "saved") {
    return savedPassageChange({ grimoireId, passageId }, written.version);
  }
  const reason = TASK_REASONS[written.kind];
  if (written.kind === "duplicate") {
    const { text, checkedOff } = written;
    return refuse(
      reason,
      t("grimoireOverview.adder.already", { text, checkedOff: String(checkedOff) }),
    );
  }
  if (written.kind === "inactive") {
    return refuse(reason, t("passages.changeProblems.inactive"));
  }
  return refuse(reason, t("quickAdd.passageUnavailable"));
}

// A union's own error doesn't say which part of the request is wrong.
function invalidQuickAdd(t: Translate, _error: z.ZodError, request: unknown): InvalidInput {
  const issue = QUICK_ADD_REQUEST.safeParse(request).error?.issues[0];
  if (issue?.path[0] === "text") {
    return {
      text: t("quickAdd.problem", { problem: issue.message, max: TASK_LINE_MAX }),
      reason: "invalid-text",
    };
  }
  return { text: t("quickAdd.choosePassage"), reason: "invalid-input" };
}

const saveQuickAddAction: UserAction<QuickAddRequest, ActionResult<SavedQuickAdd>> = userAction(
  {
    name: "task.quick-add",
    schema: ANY_QUICK_ADD,
    failed: "quickAdd.failed",
    invalid: invalidQuickAdd,
  },
  saveQuickAdd,
);

export { listQuickAddGrimoiresAction, saveQuickAddAction };
