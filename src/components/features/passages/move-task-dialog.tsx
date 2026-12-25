"use client";

import { useTranslations } from "next-intl";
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
import type {
  MoveGrimoire,
  MovePassage,
} from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";
import type { Translate } from "@/i18n/translate.ts";
import { itemWords } from "@/util/features/passages/item-words.ts";

function carriedOver(task: Task): "plain" | "recurring" | "checkedOff" {
  if (task.recurring) {
    return "recurring";
  }
  return task.checkedOff ? "checkedOff" : "plain";
}

function taskHint(
  t: Translate,
  task: Task,
  destination: MovePassage,
  current: GrimoireId,
): string {
  const { passage, grimoire } = destination;
  if (passage.type !== "task") {
    if (task.taskNumber !== null) {
      return t(`passages.leavesTasks.${carriedOver(task)}`, {
        name: passage.name,
      });
    }
    return "";
  }
  if (task.taskNumber === null) {
    return t("passages.newTaskNumber.plain", {
      name: grimoire.name,
      number: grimoire.nextTaskNumber,
    });
  }
  if (grimoire.id === current) {
    return t("passages.sameTaskNumber", {
      name: grimoire.name,
      number: task.taskNumber,
    });
  }
  return t(`passages.newTaskNumber.${carriedOver(task)}`, {
    name: grimoire.name,
    number: grimoire.nextTaskNumber,
  });
}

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
  readonly passage: Passage;
  readonly grimoires: readonly MoveGrimoire[];
  readonly grimoireId: GrimoireId;
  readonly changes: PassageChanges;
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const t = useTranslations();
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
  const words = itemWords(passage.type);
  let hint = "";
  let { options } = passageField;
  if (destination === undefined) {
    options = [{ value: "", label: t("passages.noMovePassages") }];
  } else {
    hint = taskHint(t, task, destination, grimoireId);
  }
  return (
    <FormDialog
      title={t(`${words}.move.title`)}
      description={t(`${words}.move.description`)}
      closeLabel={t("passages.close")}
      closeDisabled={busy}
      open={open}
      onOpenChange={setOpen}
      onClosed={onClosed}
      finalFocus={finalFocus}
    >
      <OriginalText label={t(`${words}.move.original`)} text={task.text} />
      <Stack as="form" gap={3} onSubmit={submit}>
        <SelectField
          label={t("passages.fields.grimoire")}
          name="grimoire"
          value={destinationGrimoire}
          onValueChange={chooseGrimoire}
          disabled={busy}
          options={grimoires.map((each) => {
            let { name } = each;
            if (each.id === grimoireId) {
              name = t("passages.thisGrimoire", { name });
            }
            return grimoireOption(t, { ...each, name }, !each.active);
          })}
        />
        <SelectField
          label={t("passages.fields.passage")}
          name="passage"
          {...passageField}
          disabled={busy || destination === undefined}
          options={options}
        />
        {hint !== "" && <FieldHint aria-live="polite">{hint}</FieldHint>}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
          <Button
            type="submit"
            busy={busy}
            disabled={destination === undefined}
            icon="move-task"
          >
            {t(`${words}.move.title`)}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { TaskMoveDialog };
