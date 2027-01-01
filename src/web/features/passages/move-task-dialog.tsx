"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useState } from "react";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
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
import { useSavingDialog } from "@/web/shared/use-form-dialog.ts";

interface Destination {
  readonly goal: MoveGoal;
  readonly passage: Passage;
}

/** The other active goals, each with its collection of the same kind. */
function destinationsFor(
  goals: readonly MoveGoal[],
  current: GoalId,
  { type: kind }: Passage,
): readonly Destination[] {
  return goals.flatMap((goal) => {
    const passage = goal.passages.find(({ type }) => type === kind);
    return goal.active && goal.id !== current && passage !== undefined ? [{ goal, passage }] : [];
  });
}

function carriedOver(task: Task): "plain" | "recurring" | "checkedOff" {
  if (task.recurring) {
    return "recurring";
  }
  return task.checkedOff ? "checkedOff" : "plain";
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
  readonly goals: readonly MoveGoal[];
  /** The goal that the item is in, which the dialog doesn't offer. */
  readonly goalId: GoalId;
  readonly changes: PassageChanges;
  readonly onMoved?: (goal: MoveGoal) => void;
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const t = useTranslations();
  const [chosen, setChosen] = useState<string | undefined>();
  const { frame, busy, problem, refuse, submitted, save } = useSavingDialog({
    initiallyOpen: true,
    blocked,
  });
  const destinations = destinationsFor(goals, goalId, passage);
  const destination = destinations.find(({ goal }) => goal.id === chosen) ?? destinations[0];
  function didMove(target: Destination): Promise<boolean> {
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
      reportAsyncEventFailure(save(() => didMove(destination)));
    }
  }
  const words = itemWords(passage.type);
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
        {destination === undefined ? (
          <EmptyText>{t("partMove.noGoals")}</EmptyText>
        ) : (
          <SelectField
            label={t("passages.fields.goal")}
            name="goal"
            value={destination.goal.id}
            onValueChange={setChosen}
            disabled={busy}
            options={destinations.map(({ goal }) => goalOption(t, goal))}
          />
        )}
        {destination !== undefined && task.taskNumber !== null && (
          <FieldHint aria-live="polite">
            {t(`passages.newTaskNumber.${carriedOver(task)}`, {
              name: destination.goal.name,
              number: destination.goal.nextTaskNumber,
            })}
          </FieldHint>
        )}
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
