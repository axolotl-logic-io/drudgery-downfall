"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { SelectControl } from "@/components/base/field.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import {
  type ValidateText,
  validateTaskText,
} from "@/components/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/components/features/passages/task-form-dialog.tsx";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { PassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";

function HomeTaskAdd({
  passages: { choices, defaultId },
  action: { run, busy },
}: {
  readonly passages: StreakTaskPassages;
  readonly action: Omit<PassageChangeAction, "report">;
}): JSX.Element | null {
  const t = useTranslations();
  const [picked, setPicked] = useState<string | undefined>();
  function validate(text: string): ReturnType<ValidateText> {
    return validateTaskText(t, text);
  }
  const passage =
    choices.find(({ id }) => id === (picked ?? defaultId)) ?? choices[0];
  if (passage === undefined) {
    return null;
  }
  const { id: passageId, grimoireId, grimoireName, name } = passage;
  return (
    <TaskFormDialog
      label={t("taskWords.task")}
      validate={validate}
      blocked={busy}
      cancelLabel={t("home.cancel")}
      submitLabel={t("home.add")}
      title={t("home.addTask")}
      closeLabel={t("home.close")}
      onClosed={(): void => {
        setPicked(undefined);
      }}
      trigger={
        <Button className="self-start" variant="link" icon="plus">
          {t("home.addTask")}
        </Button>
      }
      after={
        <SelectControl
          label={t("passages.fields.passage")}
          disabled={busy}
          onValueChange={setPicked}
          value={passageId}
          options={choices.map((choice) => ({
            value: choice.id,
            label: t("home.passageName", {
              grimoire: choice.grimoireName,
              passage: choice.name,
            }),
          }))}
        />
      }
      defaultCadence="daily"
      offerCadence={true}
      onSave={(draft: TaskDraft, refuse: Refuse): Promise<boolean> =>
        run(
          { grimoireId, passageId, change: { kind: "add", ...draft } },
          {
            formProblem: refuse,
            savedStatus: t("home.taskAdded", {
              text: draft.text,
              grimoire: grimoireName,
              passage: name,
            }),
          },
        )
      }
    />
  );
}

export { HomeTaskAdd };
