"use client";

import { type JSX, useCallback, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { SelectControl } from "@/components/base/field.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { PassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";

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
  readonly action: Omit<PassageChangeAction, "report">;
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
