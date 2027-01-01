"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useRef } from "react";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import type { SavedPassage } from "@/domain/features/passages/passage.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { FIRST_DAYS } from "@/shared/constants/schedules.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, FormStatus } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { DaysField } from "@/web/features/schedules/days-field.tsx";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

function NewEssayDialog({ goalId }: { readonly goalId: GoalId }): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const { frame, busy, problem, submitted, start } = useFormDialog(
    t("goalOverview.newPassage.failed"),
  );
  const isNameRefused = problem?.field === "name";
  function make(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const sent = new FormData(form);
    const name = String(sent.get("name") ?? "").trim();
    start(() => saveEssayAction(sent), {
      onSaved: ({ passageId }: SavedPassage): void => {
        if (passageId !== undefined) {
          router.push(goalPath(goalId, passageId));
        }
      },
      onProblem: ({ field }: ShownProblem): void => {
        if (field === "name") {
          nameRef.current?.focus();
        }
      },
      notice: ({ passageId }: SavedPassage): string | undefined =>
        passageId === undefined ? t("goalOverview.allPassages.made", { passage: name }) : undefined,
    });
  }
  return (
    <FormDialog
      title={t("goalOverview.newPassage.title")}
      closeLabel={t("goalOverview.newPassage.close")}
      {...frame}
      initialFocus={(): HTMLElement | null => nameRef.current}
      trigger={
        <Button variant="chip" size="sm" icon="plus" data-add={true} data-new-passage="">
          {t("goalOverview.allPassages.newPassage")}
        </Button>
      }
    >
      <Stack as="form" gap={4} onSubmit={make}>
        <input name="goalId" type="hidden" value={goalId} />
        <TextField
          ref={nameRef}
          autoComplete="off"
          label={t("essay.title")}
          hint={`${t("goalOverview.newPassage.hint")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}`}
          name="name"
          error={isNameRefused ? problem.text : undefined}
          required={true}
        />
        <DaysField days={FIRST_DAYS.essay} />
        {problem !== undefined && !isNameRefused && <Alert>{problem.text}</Alert>}
        <FormStatus>{busy === true && t("goalOverview.newPassage.creating")}</FormStatus>
        <DialogActions>
          <DialogCancel disabled={busy}>{t("goalOverview.newPassage.cancel")}</DialogCancel>
          <Button busy={busy} type="submit">
            {t("goalOverview.newPassage.create")}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { NewEssayDialog };
