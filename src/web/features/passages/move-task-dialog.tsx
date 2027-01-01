"use client";

import { useTranslations } from "next-intl";
import type { JSX, SubmitEvent } from "react";
import type { MoveGoal, MovePassage } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { SelectField } from "@/web/base/field.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, EmptyText } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { goalOption } from "@/web/features/goals/goal-option.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { OriginalText } from "@/web/features/passages/original-text.tsx";
import type { PassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/web/features/passages/use-passage-destination.ts";
import { useSavingDialog } from "@/web/shared/use-form-dialog.ts";

function carriedOver(task: Task): "plain" | "recurring" | "checkedOff" {
  if (task.recurring) {
    return "recurring";
  }
  return task.checkedOff ? "checkedOff" : "plain";
}

function taskHint(
  t: Translate,
  { task, from }: { readonly task: Task; readonly from: Passage },
  destination: MovePassage,
  current: GoalId,
): string {
  const { passage, goal } = destination;
  const becomesTask = t("passages.newTaskNumber.plain", {
    name: goal.name,
    number: goal.nextTaskNumber,
  });
  if (passage.type === "tally") {
    return task.taskNumber === null ? "" : t(`passages.leavesTasks.${carriedOver(task)}`);
  }
  if (passage.type === "habit" && from.type !== "habit") {
    return t("passages.turnsInto.habit");
  }
  if (task.taskNumber === null) {
    return becomesTask;
  }
  if (from.type === "habit" && passage.type !== "habit") {
    const turns = t("passages.turnsInto.task");
    return goal.id === current ? turns : `${turns} ${becomesTask}`;
  }
  if (goal.id === current) {
    return t("passages.sameTaskNumber", {
      name: goal.name,
      number: task.taskNumber,
    });
  }
  return t(`passages.newTaskNumber.${carriedOver(task)}`, {
    name: goal.name,
    number: goal.nextTaskNumber,
  });
}

function TaskMoveDialog({
  task,
  passage,
  goals,
  goalId,
  changes: { runOn, busy: blocked },
  onMoved,
  finalFocus,
  onClosed,
}: {
  readonly task: Task;
  readonly passage: Passage;
  /** Can leave out the item's own goal, to offer only a move to another. */
  readonly goals: readonly MoveGoal[];
  readonly goalId: GoalId;
  readonly changes: PassageChanges;
  readonly onMoved?: (goal: MoveGoal) => void;
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const t = useTranslations();
  const { frame, busy, problem, refuse, submitted, save } = useSavingDialog({
    initiallyOpen: true,
    blocked,
  });
  const start = goals.find(({ id }) => id === goalId) ?? goals.find(({ active }) => active);
  const {
    goalId: destinationGoal,
    goal,
    passage: chosen,
    chooseGoal,
    passageField,
  } = usePassageDestination<Passage, MoveGoal>(goals, start?.id ?? goalId, passage);
  let destination: MovePassage | undefined;
  if (goal?.active === true && chosen !== undefined) {
    destination = { goal, passage: chosen };
  }
  function didMove(target: MovePassage): Promise<boolean> {
    return runOn(
      passage.id,
      {
        kind: "move",
        id: task.id,
        destination: target.passage.id,
        destinationGoal: target.goal.id,
      },
      {
        formProblem: refuse,
        onSaved: (): void => {
          onMoved?.(target.goal);
        },
      },
    );
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) !== undefined && destination !== undefined) {
      const target = destination;
      reportAsyncEventFailure(save(() => didMove(target)));
    }
  }
  const words = itemWords(passage.type);
  let hint = "";
  if (destination !== undefined) {
    hint = taskHint(t, { task, from: passage }, destination, goalId);
  }
  return (
    <FormDialog
      title={t(`${words}.move.title`)}
      description={t(`${words}.move.description`)}
      closeLabel={t("passages.close")}
      {...frame}
      onClosed={onClosed}
      finalFocus={finalFocus}
    >
      <OriginalText label={t(`${words}.move.original`)} text={task.text} />
      <Stack as="form" gap={3} onSubmit={submit}>
        {start === undefined ? (
          <EmptyText>{t("partMove.noGoals")}</EmptyText>
        ) : (
          <>
            <SelectField
              label={t("passages.fields.goal")}
              name="goal"
              value={destinationGoal}
              onValueChange={chooseGoal}
              disabled={busy}
              options={goals.map((each) => {
                let { name } = each;
                if (each.id === goalId) {
                  name = t("passages.thisGoal", { name });
                }
                return goalOption(t, { ...each, name }, !each.active);
              })}
            />
            <SelectField
              label={t("passages.fields.collection")}
              name="passage"
              {...passageField}
              disabled={busy || destination === undefined}
            />
          </>
        )}
        {hint !== "" && <FieldHint aria-live="polite">{hint}</FieldHint>}
        {problem !== undefined && <Alert>{problem.text}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
          <Button type="submit" busy={busy} disabled={destination === undefined} icon="move-task">
            {t(`${words}.move.title`)}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { TaskMoveDialog };
