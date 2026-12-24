"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { SelectField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import { OriginalText } from "@/components/features/passages/original-text.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { MovePassage } from "@/domain/features/passages/move-choices.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { TaskMoveDialogProps } from "@/hooks/features/passages/use-task-move.ts";

function taskHint(
  task: Task,
  destination: MovePassage,
  current: GrimoireId,
): string {
  const { passage, grimoire } = destination;
  if (passage.type !== "task") {
    if (task.taskNumber !== null) {
      return PASSAGES_COPY.leavesTasks(
        passage.name,
        task.recurring || task.checkedOff,
      );
    }
    return "";
  }
  if (task.taskNumber === null) {
    return PASSAGES_COPY.becomesTask(grimoire.name, grimoire.nextTaskNumber);
  }
  if (grimoire.id === current) {
    return PASSAGES_COPY.sameTaskNumber(grimoire.name, task.taskNumber);
  }
  return PASSAGES_COPY.newTaskNumber(grimoire.name, grimoire.nextTaskNumber);
}

function TaskMoveDialog({
  task,
  open,
  onOpenChange,
  busy,
  finalFocus,
  onSubmit,
  problem,
  grimoires,
  grimoireId,
  destination,
  destinationGrimoire,
  onChooseGrimoire,
  passageField,
}: TaskMoveDialogProps): JSX.Element | null {
  if (task === undefined) {
    return null;
  }
  const copy = PASSAGES_COPY.move;
  let hint = "";
  let { options } = passageField;
  if (destination === undefined) {
    options = [{ value: "", label: PASSAGES_COPY.noMovePassages }];
  } else {
    hint = taskHint(task, destination, grimoireId);
  }
  return (
    <FormDialog
      title={copy.title}
      description={copy.description}
      closeLabel={PASSAGES_COPY.close}
      closeDisabled={busy}
      trigger={null}
      open={open}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
    >
      <OriginalText label={copy.original} text={task.text} />
      <Stack as="form" gap={3} onSubmit={onSubmit}>
        <SelectField
          label={PASSAGES_COPY.fields.grimoire}
          name="grimoire"
          value={destinationGrimoire}
          onValueChange={onChooseGrimoire}
          disabled={busy}
          options={grimoires.map((each) => {
            let { name } = each;
            if (each.id === grimoireId) {
              name = PASSAGES_COPY.thisGrimoire(name);
            }
            return grimoireOption({ ...each, name }, !each.active);
          })}
        />
        <SelectField
          label={PASSAGES_COPY.fields.passage}
          name="passage"
          {...passageField}
          disabled={busy || destination === undefined}
          options={options}
        />
        {hint !== "" && <FieldHint aria-live="polite">{hint}</FieldHint>}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{PASSAGES_COPY.cancel}</DialogCancel>
          <Button
            type="submit"
            busy={busy}
            disabled={busy || destination === undefined}
            icon="move-task"
          >
            {copy.title}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { TaskMoveDialog };
