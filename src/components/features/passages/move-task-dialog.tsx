"use client";

import { type JSX, type SubmitEvent, useState } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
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
import type {
  MoveGrimoire,
  MovePassage,
} from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";

function taskHint(
  task: Task,
  destination: MovePassage,
  current: GrimoireId,
): string {
  const { passage, grimoire } = destination;
  if (passage.type !== "task") {
    if (task.taskNumber !== null) {
      return PASSAGES_COPY.leavesTasks(passage.name, task);
    }
    return "";
  }
  if (task.taskNumber === null) {
    return PASSAGES_COPY.becomesTask(grimoire.name, grimoire.nextTaskNumber);
  }
  if (grimoire.id === current) {
    return PASSAGES_COPY.sameTaskNumber(grimoire.name, task.taskNumber);
  }
  return PASSAGES_COPY.newTaskNumber(
    grimoire.name,
    grimoire.nextTaskNumber,
    task,
  );
}

// Moves a task to another passage. It is open from the start, and the caller
// mounts a new one for each move so a cancelled choice is discarded.
function TaskMoveDialog({
  task,
  passage,
  grimoires,
  grimoireId,
  changes: { runOn, busy },
  finalFocus,
  onClosed,
}: {
  readonly task: Task;
  // The passage that the task leaves.
  readonly passage: Passage;
  readonly grimoires: readonly MoveGrimoire[];
  readonly grimoireId: GrimoireId;
  readonly changes: PassageChanges;
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(true);
  const [problem, setProblem] = useState<string | undefined>();
  const {
    grimoireId: destinationGrimoire,
    grimoire,
    passage: chosen,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<Passage, MoveGrimoire>(
    grimoires,
    grimoireId,
    passage.id,
  );
  let destination: MovePassage | undefined;
  if (grimoire?.active === true && chosen !== undefined) {
    destination = { grimoire, passage: chosen };
  }
  async function move(target: MovePassage): Promise<void> {
    setProblem(undefined);
    if (
      await runOn(
        passage.id,
        {
          kind: "move",
          id: task.id,
          destination: target.passage.id,
          destinationGrimoire: target.grimoire.id,
        },
        { formProblem: setProblem },
      )
    ) {
      setOpen(false);
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!busy && destination !== undefined) {
      reportAsyncEventFailure(move(destination));
    }
  }
  const copy = PASSAGES_COPY.wordsOf(passage.type).move;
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
      open={open}
      onOpenChange={setOpen}
      onClosed={onClosed}
      finalFocus={finalFocus}
    >
      <OriginalText label={copy.original} text={task.text} />
      <Stack as="form" gap={3} onSubmit={submit}>
        <SelectField
          label={PASSAGES_COPY.fields.grimoire}
          name="grimoire"
          value={destinationGrimoire}
          onValueChange={chooseGrimoire}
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
            disabled={destination === undefined}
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
