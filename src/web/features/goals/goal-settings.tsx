"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type SubmitEvent, useCallback, useRef, useState } from "react";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { refuseGoalDetails } from "@/web/features/goals/goal-details-input.ts";
import { GoalNameField } from "@/web/features/goals/goal-name-field.tsx";
import { goalNameInput } from "@/web/features/goals/goal-name-input.ts";
import {
  GoalStatusButton,
  REACTIVATE,
  STATUS_CHANGES,
  type StatusChange,
  useGoalStatus,
} from "@/web/features/goals/goal-status-buttons.tsx";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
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
  const [statusProblem, setStatusProblem] = useState<ShownProblem | undefined>();
  const statusChanger = useGoalStatus(id);
  const { frame, busy, sending, close, problem, refuse, submitted, run } = useFormDialog(
    t("goal.saveFailed"),
    {
      blocked: statusChanger.busy,
      onOpen: () => {
        statusChanger.clearNotice();
        setStatusProblem(undefined);
      },
    },
  );
  async function save(form: FormData, field: HTMLInputElement | null): Promise<void> {
    const isSaved = await run(() => changeGoalAction(form), { notice: t("goal.saved") });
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
  function changeStatus(change: StatusChange): void {
    setStatusProblem(undefined);
    statusChanger.change(change, { onSaved: close, onProblem: setStatusProblem });
  }
  function reactivate(change: StatusChange): void {
    statusChanger.change(change, {
      onSaved: () => {
        close();
        settingsRef.current?.focus({ preventScroll: true });
      },
    });
  }
  const changes: readonly StatusChange[] = STATUS_CHANGES[status];
  return (
    <div className="flex min-w-0 items-start gap-2">
      {status !== "active" && (
        <GoalStatusButton
          change={REACTIVATE[status]}
          changing={statusChanger.changing}
          disabled={sending}
          onChange={reactivate}
        />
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
          {problem !== undefined && problem.field === undefined && <Alert>{problem.text}</Alert>}
          <DialogActions>
            <DialogCancel disabled={busy}>{t("goal.cancel")}</DialogCancel>
            <Button type="submit" busy={sending} disabled={statusChanger.busy}>
              {t("goal.save")}
            </Button>
          </DialogActions>
        </form>
        {changes.length > 0 && (
          <Stack gap={2}>
            <div className="flex flex-wrap items-center gap-2">
              {changes.map((change) => (
                <GoalStatusButton
                  key={change.next}
                  change={change}
                  changing={statusChanger.changing}
                  disabled={sending}
                  onChange={changeStatus}
                />
              ))}
            </div>
            {statusProblem !== undefined && <Alert>{statusProblem.text}</Alert>}
          </Stack>
        )}
      </FormDialog>
    </div>
  );
}

export { GoalSettings };
