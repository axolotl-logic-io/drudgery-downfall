"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useRef } from "react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import {
  moveEssayAction,
  saveEssayAction,
} from "@/actions/features/essays/essay-settings-actions.ts";
import type { ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { announceOn } from "@/web/features/passages/arrival-note.ts";
import { EssayWordGoalField } from "@/web/features/passages/essay-word-goal-field.tsx";
import { PartMoveDialog } from "@/web/features/passages/part-move-dialog.tsx";
import type { EssaySettings } from "@/web/features/passages/passage-settings-contract.ts";
import { PassageSettingsRemove } from "@/web/features/passages/passage-settings-remove.tsx";
import { DaysField } from "@/web/features/schedules/days-field.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

function PassageSettings({
  essay,
  title,
  wordGoal,
  workDays,
  goalName,
  destinations,
}: EssaySettings): JSX.Element {
  const t = useTranslations();
  const { goalId, essayId } = essay;
  const nameRef = useRef<HTMLInputElement>(null);
  const goalRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  const { busy: removing, start: startRemoving } = useAction(t("passages.removeFailed"));
  const { frame, busy, sending, problem, submitted, start } = useFormDialog(
    t("passages.saveFailed"),
    { blocked: removing },
  );
  const isNameRefused = problem?.field === "name";
  function save(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const sent = new FormData(form);
    start(() => saveEssayAction(sent), {
      onProblem: ({ field }: ShownProblem): void => {
        if (field === "name") {
          focusNext(() => nameRef.current);
        }
      },
      notice: t("passages.saved"),
    });
  }
  return (
    <FormDialog
      title={t("essay.settings")}
      closeLabel={t("essay.close")}
      {...frame}
      initialFocus={(): boolean => {
        goalRef.current?.focus();
        return false;
      }}
      trigger={<Button variant="icon" icon="settings" label={t("essay.settings")} />}
    >
      <Stack gap={3}>
        <form className="grid gap-3" aria-label={t("essay.settings")} onSubmit={save}>
          <input name="goalId" type="hidden" value={goalId} />
          <input name="essayId" type="hidden" value={essayId} />
          <TextField
            ref={nameRef}
            label={t("essay.title")}
            hint={t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}
            name="name"
            defaultValue={title}
            required={true}
            error={isNameRefused ? problem.text : undefined}
          />
          <EssayWordGoalField
            goalRef={goalRef}
            initialValue={wordGoal === null ? "" : String(wordGoal)}
          />
          <DaysField days={workDays} />
          {problem !== undefined && !isNameRefused && <Alert>{problem.text}</Alert>}
          <DialogActions>
            <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
            <Button type="submit" busy={sending}>
              {t("passages.save")}
            </Button>
          </DialogActions>
        </form>
        <PartMoveDialog
          id={essayId}
          name={title}
          goalName={goalName}
          destinations={destinations}
          move={(destination): Promise<ActionResult> => moveEssayAction({ ...essay, destination })}
          disabled={busy}
        />
        <PassageSettingsRemove
          label={t("essay.removeEssay")}
          copy={{
            title: t("essay.removeTitle"),
            description: t("essay.removeConfirm"),
            confirm: t("essay.removeEssay"),
            cancel: t("essay.cancel"),
          }}
          onConfirm={(): void => {
            startRemoving(() =>
              announceOn(goalPath(goalId), t("passages.removed"), () => removeEssayAction(essay)),
            );
          }}
          busy={removing}
        />
      </Stack>
    </FormDialog>
  );
}

export { PassageSettings };
