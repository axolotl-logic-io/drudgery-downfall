"use client";

import { type JSX, useCallback, useState } from "react";
import { TASK_EDITOR } from "@/client/features/passages/task-editor.ts";
import type { PassageChangeAction } from "@/client/hooks/use-passage-changes.ts";
import type { Refuse, TaskDraft } from "@/client/shared/task-draft.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { SelectControl } from "@/client/shared/ui/field.tsx";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";

import { TaskComposer } from "./task-composer.tsx";

// The add row under one of Home's streak tables: a recurring task of the
// table's cadence, added to the task passage the user picks.
function HomeTaskAdd({
  passages: { choices, defaults },
  cadence,
  action: { run, busy },
}: {
  readonly passages: StreakTaskPassages;
  readonly cadence: Cadence;
  readonly action: PassageChangeAction;
}): JSX.Element | null {
  const [picked, setPicked] = useState<string | undefined>();
  const title = HOME_COPY.addTask(cadence);
  const list =
    choices.find(({ id }) => id === (picked ?? defaults[cadence])) ??
    choices[0];
  const save = useCallback(
    (draft: TaskDraft, refuse: Refuse): Promise<boolean> => {
      if (list === undefined) {
        return Promise.resolve(false);
      }
      const { id, questId, grimoireName, name } = list;
      return run(
        { questId, listId: id, change: { kind: "add", ...draft } },
        {
          formProblem: refuse,
          savedStatus: HOME_COPY.taskAdded(draft.text, grimoireName, name),
        },
      );
    },
    [list, run],
  );
  if (list === undefined) {
    return null;
  }
  return (
    <TaskComposer
      field={{ label: HOME_COPY.taskField }}
      validate={TASK_EDITOR.validate}
      blocked={busy}
      dialog={{
        cancelLabel: HOME_COPY.cancel,
        submitLabel: HOME_COPY.add,
        modal: {
          title,
          closeLabel: HOME_COPY.close,
          onCloseAutoFocus: (): true => {
            setPicked(undefined);
            return true;
          },
          trigger: (
            <Button className="self-start" variant="link" icon="plus">
              {title}
            </Button>
          ),
        },
      }}
      after={
        <SelectControl
          aria-label={HOME_COPY.passageField}
          disabled={busy}
          onValueChange={setPicked}
          value={list.id}
          options={choices.map(({ id, grimoireName, name }) => ({
            value: id,
            label: HOME_COPY.passageName(grimoireName, name),
          }))}
        />
      }
      defaultCadence={cadence}
      offerCadence={true}
      save={save}
    />
  );
}

export { HomeTaskAdd };
