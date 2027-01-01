"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Alert, Notice } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { refuseGoalDetails } from "@/web/features/goals/goal-details-input.ts";
import { GoalNameField } from "@/web/features/goals/goal-name-field.tsx";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
import { focusStarted } from "@/web/features/passages/arrival-note.ts";
import { useAction } from "@/web/shared/use-action.ts";

function StartingHabits(): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const habits = [
    { name: t("newGoal.habits.makeProgress"), hint: t("newGoal.habits.progressHint") },
    { name: t("newGoal.habits.makeEasier"), hint: t("newGoal.habits.easierHint") },
  ];
  return (
    <section aria-labelledby={headingId}>
      <Heading as="h2" id={headingId} size="group">
        {t("newGoal.habits.title")}
      </Heading>
      <ul className="divide-y divide-line-row">
        {habits.map(({ name, hint }) => (
          <li key={name} className="flex flex-wrap items-center gap-x-3 py-2">
            <Icon name="list-habit" tone="primary" />
            <span className="min-w-0 flex-1">
              {name}
              <span className="block text-sm text-muted">{hint}</span>
            </span>
            <span className="text-sm text-muted">{t("newGoal.habits.schedule")}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t("newGoal.habits.change")}</p>
    </section>
  );
}

function NewGoalForm({ active }: { readonly active: number }): JSX.Element {
  const t = useTranslations();
  const isHydrated = useIsHydrated();
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const { busy, start } = useAction(t("newGoal.failed"), { onProblem: setProblem });
  const formRef = useRef<HTMLFormElement>(null);
  // Sending the same form again makes one goal, even if an answer was lost.
  const submissionRef = useRef<string | undefined>(undefined);
  // Next can keep this page after the goal starts, and show it for the next one.
  useLayoutEffect(() => {
    const form = formRef.current;
    return (): void => {
      if (submissionRef.current !== undefined) {
        submissionRef.current = undefined;
        form?.reset();
      }
    };
  }, []);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const form = event.currentTarget;
    const refused = refuseGoalDetails(t, form);
    if (refused !== undefined) {
      setProblem({ kind: "problem", ...refused });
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
    <Stack
      as="form"
      className="max-w-prose"
      gap={4}
      noValidate={true}
      onSubmit={submit}
      ref={formRef}
    >
      <GoalNameField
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
      <StartingHabits />
      {problem !== undefined && problem.field === undefined && <Alert>{problem.text}</Alert>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line-row pt-3">
        <p className="min-w-0 grow text-sm text-muted">
          {t("newGoal.activeCount", { count: active, max: ACTIVE_GOALS_MAX })}
        </p>
        <Link href={GOALS_PATH} {...buttonAppearance({ variant: "secondary" })}>
          {t("newGoal.cancel")}
        </Link>
        <Button busy={busy} disabled={!isHydrated} type="submit">
          {t("newGoal.start")}
        </Button>
      </div>
    </Stack>
  );
}

function NewGoal({ active }: { readonly active: number }): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={4}>
      <p className="max-w-prose text-muted">{t("newGoal.description")}</p>
      {active < ACTIVE_GOALS_MAX && <NewGoalForm active={active} />}
      {active >= ACTIVE_GOALS_MAX && (
        <Notice>
          {t("goalStatus.limited", { max: ACTIVE_GOALS_MAX })}{" "}
          <Link href={GOALS_PATH}>{t("newGoal.openGoals")}</Link>
        </Notice>
      )}
    </Stack>
  );
}

export { NewGoal };
