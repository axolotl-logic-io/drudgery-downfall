"use server";

import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { TASK_REASONS } from "@/actions/features/passages/task-reasons.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  recordRefusedInput,
  requestedAction,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type SavedPassageChange,
  type TaskChange,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

const TASK_ACTIONS: Readonly<Record<TaskChange["kind"], ActionName>> = {
  add: "task.add",
  edit: "task.edit",
  split: "task.split",
  check: "task.check-off",
  remove: "task.remove",
  move: "task.move",
  place: "task.reorder",
  undo: "task.undo-change",
};

function isTextProblem({ issues: [issue] }: z.ZodError): boolean {
  const [, field, part] = issue?.path ?? [];
  return field === "text" || (field === "texts" && part !== undefined);
}

type TaskResult = ActionResult<SavedPassageChange>;

async function changeTask(
  t: Translate,
  record: ActionRecord,
  request: unknown,
): Promise<TaskResult> {
  record.at(requestedPlace(request));
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    if (isTextProblem(input.error)) {
      await recordRefusedInput(record, "invalid-text");
      return {
        kind: "problem",
        text: t("passages.invalidText", { max: TASK_LINE_MAX }),
      };
    }
    await recordRefusedInput(record, "invalid-input");
    return { kind: "problem", text: t("passages.changeProblems.invalid") };
  }
  const { grimoireId, passageId, change } = input.data;
  if (change.kind === "check" && !change.checkedOff) {
    record.named("task.undo-check-off");
  }
  const user = await requireUser();
  record.by(user.id);
  const written = await writePassageContents(
    user.id,
    grimoireId,
    passageId,
    change,
  );
  if (change.kind === "place" && written.kind === "unchanged") {
    return { kind: "saved" };
  }
  if (written.kind !== "saved") {
    record.refused(TASK_REASONS[written.kind]);
  }
  if (written.kind === "duplicate") {
    const already =
      change.kind === "move"
        ? "passages.alreadyThere"
        : "grimoireOverview.adder.already";
    return {
      kind: "problem",
      text: t(already, {
        text: written.text,
        checkedOff: String(written.checkedOff),
      }),
    };
  }
  if (written.kind !== "saved") {
    return {
      kind: "problem",
      text: t(`passages.changeProblems.${written.kind}`),
    };
  }
  if (
    change.kind === "move" ||
    change.kind === "place" ||
    change.kind === "undo"
  ) {
    return { kind: "saved" };
  }
  return savedPassageChange({ grimoireId, passageId }, written.version);
}

async function changeTaskAction(request: unknown): Promise<TaskResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        requestedAction(request, TASK_ACTIONS, "task.edit"),
        (record) => changeTask(t, record, request),
      ),
    (text) => ({ kind: "problem", text }),
    t("passages.changeFailed"),
  );
}

export { changeTaskAction };
