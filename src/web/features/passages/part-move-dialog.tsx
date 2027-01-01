"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useState } from "react";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { SelectField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, EmptyText } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { goalOption } from "@/web/features/goals/goal-option.ts";
import { announceOn } from "@/web/features/passages/arrival-note.ts";
import type { EssaySettings } from "@/web/features/passages/passage-settings-contract.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

/** Moves something that has its own page, such as an essay, to another goal. */
function PartMoveDialog({
  id,
  name,
  goalName,
  destinations,
  move,
  disabled,
}: {
  readonly id: string;
  readonly name: string;
  readonly move: (destination: GoalId) => Promise<ActionResult>;
  readonly disabled: boolean;
} & Pick<EssaySettings, "destinations" | "goalName">): JSX.Element {
  const t = useTranslations();
  const [chosen, setChosen] = useState<string | undefined>();
  const { frame, busy, sending, problem, submitted, start } = useFormDialog(t("partMove.failed"));
  const goal = destinations.find((each) => each.id === chosen) ?? destinations[0];
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) !== undefined && goal !== undefined) {
      start(() =>
        announceOn(goalPath(goal.id, id), t("partMove.moved", { goal: goalName }), () =>
          move(goal.id),
        ),
      );
    }
  }
  return (
    <FormDialog
      title={t("partMove.title")}
      description={t("partMove.description", { name })}
      closeLabel={t("partMove.close")}
      {...frame}
      trigger={
        <Button className="justify-self-start" variant="link" disabled={disabled}>
          {t("partMove.open")}
        </Button>
      }
    >
      <Stack as="form" gap={3} onSubmit={submit}>
        {goal === undefined ? (
          <EmptyText>{t("partMove.noGoals")}</EmptyText>
        ) : (
          <SelectField
            label={t("passages.fields.goal")}
            name="goal"
            value={goal.id}
            onValueChange={setChosen}
            disabled={busy}
            options={destinations.map((each) => goalOption(t, each))}
          />
        )}
        {problem !== undefined && <Alert>{problem.text}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("partMove.cancel")}</DialogCancel>
          <Button type="submit" busy={sending} disabled={goal === undefined}>
            {t("partMove.move")}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { PartMoveDialog };
