"use client";

import { type JSX, useCallback, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { SelectControl } from "@/components/base/field.tsx";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { PassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";

// The add button under Home's recurring tasks: a daily task unless the user
// picks another cadence, added to the task passage they pick.
function HomeTaskAdd({
  passages: { choices, defaultId },
  action: { run, busy },
}: {
  readonly passages: StreakTaskPassages;
  readonly action: Omit<PassageChangeAction, "report">;
}): JSX.Element | null {
  const [picked, setPicked] = useState<string | undefined>();
  const passage =
    choices.find(({ id }) => id === (picked ?? defaultId)) ?? choices[0];
  const save = useCallback(
    (draft: TaskDraft, refuse: Refuse): Promise<boolean> => {
      if (passage === undefined) {
        return Promise.resolve(false);
      }
      const { id, grimoireId, grimoireName, name } = passage;
      return run(
        { grimoireId, passageId: id, change: { kind: "add", ...draft } },
        {
          formProblem: refuse,
          savedStatus: HOME_COPY.taskAdded(draft.text, grimoireName, name),
        },
      );
    },
    [passage, run],
  );
  if (passage === undefined) {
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
        title: HOME_COPY.addTask,
        closeLabel: HOME_COPY.close,
        finalFocus: (): true => {
          setPicked(undefined);
          return true;
        },
        trigger: (
          <Button className="self-start" variant="link" icon="plus">
            {HOME_COPY.addTask}
          </Button>
        ),
      }}
      after={
        <SelectControl
          label={HOME_COPY.passageField}
          disabled={busy}
          onValueChange={setPicked}
          value={passage.id}
          options={choices.map(({ id, grimoireName, name }) => ({
            value: id,
            label: HOME_COPY.passageName(grimoireName, name),
          }))}
        />
      }
      defaultCadence="daily"
      offerCadence={true}
      onSave={save}
    />
  );
}

export { HomeTaskAdd };
