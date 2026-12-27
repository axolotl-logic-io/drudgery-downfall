"use server";

import { getTranslations } from "next-intl/server";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { TASK_REASONS } from "@/actions/features/passages/task-reasons.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import {
  NEW_PASSAGE_QUICK_ADD,
  type NewPassageQuickAdd,
  QUICK_ADD_REQUEST,
  type QuickAddGrimoires,
  type SavedQuickAdd,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";
import { addTaskToNewPassage } from "@/server/features/passages/new-passage-task.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

// This only reads, so it isn't one of the recorded actions.
async function listQuickAddGrimoiresAction(): Promise<
  ActionResult<QuickAddGrimoires>
> {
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
  t: Translate,
  record: ActionRecord,
  request: NewPassageQuickAdd,
): Promise<ActionResult<SavedQuickAdd>> {
  const user = await requireUser();
  record.by(user.id);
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
  record.refused(written.kind);
  if (written.kind === "name-taken") {
    return {
      kind: "problem",
      text: t("passages.nameTaken", {
        grimoire: written.grimoireName,
        passage: written.passageName.trim(),
      }),
    };
  }
  return { kind: "problem", text: t("grimoire.unavailable") };
}

async function saveQuickAdd(
  t: Translate,
  record: ActionRecord,
  request: unknown,
): Promise<ActionResult<SavedQuickAdd>> {
  record.at(requestedPlace(request));
  const inNewPassage = NEW_PASSAGE_QUICK_ADD.safeParse(request);
  if (inNewPassage.success) {
    return await saveInNewPassage(t, record, inNewPassage.data);
  }
  const input = QUICK_ADD_REQUEST.safeParse(request);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "text") {
      recordRefusedInput(record, "invalid-text");
      return {
        kind: "problem",
        text: t("quickAdd.problem", {
          problem: issue.message,
          max: TASK_LINE_MAX,
        }),
      };
    }
    recordRefusedInput(record, "invalid-input");
    return { kind: "problem", text: t("quickAdd.choosePassage") };
  }
  const { grimoireId, passageId, ...task } = input.data;
  const user = await requireUser();
  record.by(user.id);
  const written = await writePassageContents(user.id, grimoireId, passageId, {
    kind: "quick-add",
    ...task,
  });
  if (written.kind === "saved") {
    return savedPassageChange({ grimoireId, passageId }, written.version);
  }
  record.refused(TASK_REASONS[written.kind]);
  if (written.kind === "duplicate") {
    return {
      kind: "problem",
      text: t("grimoireOverview.adder.already", {
        text: written.text,
        checkedOff: String(written.checkedOff),
      }),
    };
  }
  if (written.kind === "inactive") {
    return { kind: "problem", text: t("passages.changeProblems.inactive") };
  }
  return { kind: "problem", text: t("quickAdd.passageUnavailable") };
}

async function saveQuickAddAction(
  request: unknown,
): Promise<ActionResult<SavedQuickAdd>> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("task.quick-add", (record) =>
        saveQuickAdd(t, record, request),
      ),
    (text) => ({ kind: "problem", text }),
    t("quickAdd.failed"),
  );
}

export { listQuickAddGrimoiresAction, saveQuickAddAction };
