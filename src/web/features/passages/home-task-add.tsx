"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { Button } from "@/web/base/button.tsx";
import { SelectField } from "@/web/base/field.tsx";
import type { Refuse, TaskDraft } from "@/web/features/passages/task-draft.ts";
import { type ValidateText, validateTaskText } from "@/web/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/web/features/passages/task-form-dialog.tsx";
import type { PassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";

function HomeTaskAdd({
  passages: { choices, defaultId },
  action: { run, busy },
}: {
  readonly passages: StreakTaskPassages;
  readonly action: Pick<PassageChangeAction, "run" | "busy">;
}): JSX.Element | null {
  const t = useTranslations();
  const [picked, setPicked] = useState<string | undefined>();
  function validate(text: string): ReturnType<ValidateText> {
    return validateTaskText(t, text);
  }
  const passage = choices.find(({ id }) => id === (picked ?? defaultId)) ?? choices[0];
  if (passage === undefined) {
    return null;
  }
  const { id: passageId, goalId, goalName } = passage;
  return (
    <TaskFormDialog
      label={t("habitWords.task")}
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
        <SelectField
          label={t("passages.fields.goal")}
          disabled={busy}
          onValueChange={setPicked}
          value={passageId}
          options={choices.map((choice) => ({
            value: choice.id,
            label: choice.goalName,
          }))}
        />
      }
      kind="habit"
      onSave={({ text, schedule }: TaskDraft, refuse: Refuse): Promise<boolean> =>
        run(
          { goalId, passageId, change: { kind: "add", text, schedule } },
          {
            formProblem: refuse,
            status: t("home.taskAdded", { text, goal: goalName }),
          },
        )
      }
    />
  );
}

export { HomeTaskAdd };
