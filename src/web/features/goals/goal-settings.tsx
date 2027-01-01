"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type SubmitEvent, useCallback, useRef } from "react";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { GOAL_DETAIL_FIELDS, refuseGoalDetails } from "@/web/features/goals/goal-details-input.ts";
import { GoalNameField } from "@/web/features/goals/goal-name-field.tsx";
import { goalNameInput } from "@/web/features/goals/goal-name-input.ts";
import { GoalStatusField } from "@/web/features/goals/goal-status-buttons.tsx";
import { chosenChange, REACTIVATE } from "@/web/features/goals/goal-status-changes.ts";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

function GoalSettings({
  goal: { id, name, motivation, status },
  membersLink,
}: {
  readonly goal: Pick<Goal, "id" | "name" | "motivation" | "status">;
  readonly membersLink?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const settingsRef = useRef<HTMLButtonElement>(null);
  const reactivation = useAction(t("goalStatus.failed"));
  const { frame, busy, sending, close, problem, refuse, submitted, run } = useFormDialog(
    t("goal.saveFailed"),
    {
      fields: GOAL_DETAIL_FIELDS,
      blocked: reactivation.busy,
      onOpen: reactivation.clearNotice,
    },
  );
  async function save(form: FormData, field: HTMLInputElement | null): Promise<void> {
    const isSaved = await run(() => changeGoalAction(form), {
      notice: t(chosenChange(status, form)?.saved ?? "goal.saved"),
    });
    if (!isSaved) {
      field?.focus();
    }
  }
  function saveDetails(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const refused = refuseGoalDetails(t, form);
    if (refused !== undefined) {
      refuse(refused.text, refused.field);
      return;
    }
    reportAsyncEventFailure(save(new FormData(form), goalNameInput(form)));
  }
  const selectTitle = useCallback((popup: HTMLDivElement): boolean => {
    const field = goalNameInput(popup);
    field?.focus();
    field?.select();
    return field === null;
  }, []);
  function reactivate({ next, saved }: (typeof REACTIVATE)[keyof typeof REACTIVATE]): void {
    reactivation.start(() => changeGoalStatusAction({ goalId: id, status: next }), {
      notice: t(saved),
      onSaved: () => {
        close();
        settingsRef.current?.focus({ preventScroll: true });
      },
    });
  }
  return (
    <div className="flex min-w-0 items-start gap-2">
      {status !== "active" && (
        <Button
          variant="secondary"
          busy={reactivation.busy}
          disabled={sending}
          onClick={(): void => {
            reactivate(REACTIVATE[status]);
          }}
        >
          {t(REACTIVATE[status].label)}
        </Button>
      )}
      {membersLink}
      <FormDialog
        title={t("goal.settings")}
        closeLabel={t("goal.closeSettings")}
        {...frame}
        initialFocus={selectTitle}
        trigger={
          <Button variant="icon" icon="settings" label={t("goal.settings")} ref={settingsRef} />
        }
      >
        <form className="grid gap-3" noValidate={true} onSubmit={saveDetails}>
          <input type="hidden" name="goalId" value={id} />
          <GoalNameField
            label={t("goal.nameLabel")}
            defaultValue={name}
            error={problem?.field === "name" ? problem.text : undefined}
            readOnly={busy}
          />
          <GoalWhyField
            defaultValue={motivation}
            error={problem?.field === "motivation" ? problem.text : undefined}
            readOnly={busy}
          />
          <GoalStatusField status={status} disabled={busy} />
          <DialogActions>
            <DialogCancel disabled={busy}>{t("goal.cancel")}</DialogCancel>
            <Button type="submit" busy={sending} disabled={reactivation.busy}>
              {t("goal.save")}
            </Button>
          </DialogActions>
        </form>
      </FormDialog>
    </div>
  );
}

export { GoalSettings };
