"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactElement,
  type SubmitEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { GOAL_DETAIL_FIELDS, refuseGoalDetails } from "@/web/features/goals/goal-details-input.ts";
import { GoalNameField } from "@/web/features/goals/goal-name-field.tsx";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
import { focusStarted } from "@/web/features/passages/arrival-note.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

interface NewGoalDialogProps {
  /** How many active goals the person has. */
  readonly active: number;
  /** The button that opens the dialog. */
  readonly trigger: ReactElement;
}

function NewGoalVisit({ active, trigger }: NewGoalDialogProps): JSX.Element {
  const t = useTranslations();
  const nameRef = useRef<HTMLInputElement>(null);
  // Sending the same form again makes one goal, even if an answer was lost.
  const submissionRef = useRef<string | undefined>(undefined);
  const { frame, busy, close, problem, refuse, submitted, start } = useFormDialog(
    t("newGoal.failed"),
    {
      fields: GOAL_DETAIL_FIELDS,
      onOpen: (): void => {
        submissionRef.current = undefined;
      },
    },
  );
  function submit(event: SubmitEvent<HTMLFormElement>): void {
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
    const submissionId = submissionRef.current ?? crypto.randomUUID();
    submissionRef.current = submissionId;
    const request = {
      submissionId,
      name: String(sent.get("name") ?? ""),
      motivation: String(sent.get("motivation") ?? ""),
    };
    start(() => focusStarted(() => startGoalAction(request)));
  }
  return (
    <FormDialog
      title={t("newGoal.title")}
      description={t("newGoal.description")}
      closeLabel={t("newGoal.close")}
      {...frame}
      initialFocus={(): HTMLElement | true => nameRef.current ?? true}
      trigger={trigger}
    >
      {active < ACTIVE_GOALS_MAX ? (
        <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
          <GoalNameField
            ref={nameRef}
            autoComplete="off"
            error={problem?.field === "name" ? problem.text : undefined}
            label={t("newGoal.nameLabel")}
            readOnly={busy}
            required={true}
          />
          <GoalWhyField
            error={problem?.field === "motivation" ? problem.text : undefined}
            readOnly={busy}
          />
          <DialogActions>
            <DialogCancel disabled={busy}>{t("newGoal.cancel")}</DialogCancel>
            <Button busy={busy} type="submit">
              {t("newGoal.start")}
            </Button>
          </DialogActions>
        </Stack>
      ) : (
        <Notice>
          {t("goalStatus.limited", { max: ACTIVE_GOALS_MAX })}{" "}
          <Link href={GOALS_PATH} onClick={close}>
            {t("newGoal.openGoals")}
          </Link>
        </Notice>
      )}
    </FormDialog>
  );
}

/** The form for a new goal, and the button that opens it. */
function NewGoalDialog(props: NewGoalDialogProps): JSX.Element {
  // Next can keep this page after the goal starts, and show it again later. Each
  // visit then begins with an empty form.
  const [visit, setVisit] = useState(0);
  useLayoutEffect(
    () => (): void => {
      setVisit((last) => last + 1);
    },
    [],
  );
  return <NewGoalVisit key={visit} {...props} />;
}

export { NewGoalDialog };
