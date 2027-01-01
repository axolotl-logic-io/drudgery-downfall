"use server";

import type { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { TASK_REASONS } from "@/actions/features/passages/task-reasons.ts";
import { requestedAction } from "@/actions/shared/requested-action.ts";
import {
  type InvalidInput,
  type UserAction,
  type UserActionContext,
  userAction,
} from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type PassageChangeRequest,
  type SavedPassageChange,
  type TaskChange,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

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

function invalidChange(t: Translate, error: z.ZodError): InvalidInput {
  return isTextProblem(error)
    ? { text: t("passages.invalidText", { max: TASK_LINE_MAX }), reason: "invalid-text" }
    : { text: t("passages.changeProblems.invalid"), reason: "invalid-input" };
}

async function changeTask(
  { t, user, record, refuse }: UserActionContext,
  { goalId, passageId, change }: PassageChangeRequest,
): Promise<ActionResult<SavedPassageChange>> {
  if (change.kind === "check" && !change.checkedOff) {
    record.named("task.undo-check-off");
  }
  const isTurned = change.kind === "edit" && change.destination !== undefined;
  const written = await writePassageContents(user.id, goalId, passageId, change);
  if (change.kind === "place" && written.kind === "unchanged") {
    return { kind: "saved" };
  }
  if (written.kind === "duplicate") {
    const already =
      change.kind === "move" || isTurned ? "passages.alreadyThere" : "goalOverview.adder.already";
    const { text, checkedOff } = written;
    return refuse(TASK_REASONS.duplicate, t(already, { text, checkedOff: String(checkedOff) }));
  }
  if (written.kind !== "saved") {
    return refuse(TASK_REASONS[written.kind], t(`passages.changeProblems.${written.kind}`));
  }
  // Undo doesn't cover a change of collection.
  if (isTurned || change.kind === "move" || change.kind === "place" || change.kind === "undo") {
    return { kind: "saved" };
  }
  return savedPassageChange({ goalId, passageId }, written.version);
}

const changeTaskAction: UserAction<
  PassageChangeRequest,
  ActionResult<SavedPassageChange>
> = userAction(
  {
    name: (request: unknown): ActionName => requestedAction(request, TASK_ACTIONS, "task.edit"),
    schema: PASSAGE_CHANGE_REQUEST,
    failed: "passages.changeFailed",
    invalid: invalidChange,
  },
  changeTask,
);

export { changeTaskAction };
