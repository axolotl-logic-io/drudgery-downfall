"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useId } from "react";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, EmptyText } from "@/web/base/form-message.tsx";
import { refuseGoalDetails } from "@/web/features/goals/goal-details-input.ts";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

type WhyGoal = Pick<Goal, "id" | "name" | "motivation">;

function whyInput(popup: HTMLElement): boolean {
  const field = popup.querySelector<HTMLTextAreaElement>("[name=motivation]");
  field?.focus();
  return field === null;
}

function GoalWhyDialog({
  goal: { id, name, motivation = "" },
}: {
  readonly goal: WhyGoal;
}): JSX.Element {
  const t = useTranslations();
  const { frame, busy, sending, problem, refuse, submitted, start } = useFormDialog(
    t("goal.saveFailed"),
  );
  function save(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const refused = refuseGoalDetails(t, form);
    if (refused !== undefined) {
      refuse(refused.text, refused.field);
      return;
    }
    const sent = new FormData(form);
    start(() => changeGoalAction(sent), { notice: t("goalOverview.why.saved") });
  }
  return (
    <FormDialog
      title={t("goalOverview.why.dialog")}
      closeLabel={t("goalOverview.why.close")}
      {...frame}
      initialFocus={whyInput}
      trigger={
        <Button variant="secondary" size="sm" icon="pencil">
          {motivation === "" ? t("goalOverview.why.add") : t("goalOverview.why.edit")}
        </Button>
      }
    >
      <form className="grid gap-3" noValidate={true} onSubmit={save}>
        <input type="hidden" name="goalId" value={id} />
        <input type="hidden" name="name" value={name} />
        <GoalWhyField
          defaultValue={motivation}
          error={problem?.field === "motivation" ? problem.text : undefined}
          readOnly={busy}
        />
        {problem !== undefined && problem.field !== "motivation" && <Alert>{problem.text}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("goalOverview.why.cancel")}</DialogCancel>
          <Button type="submit" busy={sending}>
            {t("goalOverview.why.save")}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

function GoalWhy({ goal }: { readonly goal: WhyGoal }): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { motivation = "" } = goal;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-wrap items-center gap-4 rounded-sm border border-line bg-card px-5 py-4"
    >
      <div className="min-w-0 flex-1 basis-80">
        <h2 id={headingId} className="text-sm text-muted">
          {t("goalOverview.why.title")}
        </h2>
        {motivation === "" ? (
          <EmptyText>{t("goalOverview.why.none")}</EmptyText>
        ) : (
          <p className="font-heading text-2xl wrap-anywhere whitespace-pre-line">{motivation}</p>
        )}
      </div>
      <GoalWhyDialog goal={goal} />
    </section>
  );
}

export { GoalWhy };
