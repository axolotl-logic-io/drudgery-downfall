"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type SubmitEvent, useState } from "react";
import { reviewGoalsAction } from "@/actions/features/goals/review-goals-action.ts";
import type { GoalToReview } from "@/domain/features/goals/goal-review.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Panel } from "@/web/base/panel.tsx";
import { SegmentedChoice } from "@/web/base/segmented-choice.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";
import { GoalWhyField } from "@/web/features/goals/goal-why-field.tsx";
import { useAction } from "@/web/shared/use-action.ts";

interface Choice {
  readonly status: GoalStatus;
  readonly motivation: string;
}

function needsWhy({ status, motivation }: Choice): boolean {
  return status === "active" && motivation.trim() === "";
}

function ReviewedGoal({
  goal,
  choice,
  busy,
  onChange,
}: {
  readonly goal: GoalToReview;
  readonly choice: Choice;
  readonly busy: boolean;
  readonly onChange: (id: GoalId, change: Partial<Choice>) => void;
}): JSX.Element {
  const t = useTranslations();
  const { id, name, tasks, habits, tallies, essays, lists } = goal;
  function chooseStatus(status: GoalStatus): void {
    onChange(id, { status });
  }
  function changeWhy({ currentTarget: { value } }: ChangeEvent<HTMLTextAreaElement>): void {
    onChange(id, { motivation: value });
  }
  const counts = [
    { key: "tasks", count: tasks },
    { key: "habits", count: habits },
    { key: "tallies", count: tallies },
    { key: "essays", count: essays },
    { key: "lists", count: lists },
  ] as const;
  const held = counts
    .filter(({ count }) => count > 0)
    .map(({ key, count }) => t(`review.counts.${key}`, { count }));
  return (
    <Panel as="section" aria-label={name} className="p-4 sm:p-4">
      <Stack gap={3}>
        <div className="flex flex-wrap items-center gap-3">
          <GoalSeal goal={goal} />
          <div className="min-w-0 grow basis-40">
            <Heading as="h2" size="part">
              {name}
            </Heading>
            <p className="text-sm text-muted">
              {held.length === 0 ? t("review.counts.none") : held.join(", ")}
            </p>
          </div>
          <SegmentedChoice
            label={t("review.choiceLabel", { name })}
            segments={[
              { value: "active", label: t("goalStatus.active") },
              { value: "postponed", label: t("goalStatus.postpone") },
              { value: "completed", label: t("goalStatus.complete") },
              { value: "deleted", label: t("goalStatus.delete"), tone: "danger" },
            ]}
            value={choice.status}
            disabled={busy}
            onChoose={chooseStatus}
          />
        </div>
        {choice.status === "active" && (
          <GoalWhyField
            error={needsWhy(choice) ? t("review.whyMissing") : undefined}
            readOnly={busy}
            rows={2}
            value={choice.motivation}
            onChange={changeWhy}
          />
        )}
      </Stack>
    </Panel>
  );
}

function GoalReview({ goals }: { readonly goals: readonly GoalToReview[] }): JSX.Element {
  const t = useTranslations();
  const isHydrated = useIsHydrated();
  const [changes, setChanges] = useState<ReadonlyMap<GoalId, Partial<Choice>>>(new Map());
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const { busy, start } = useAction(t("review.failed"), { onProblem: setProblem });
  function change(id: GoalId, changed: Partial<Choice>): void {
    setChanges((held) => new Map(held).set(id, { ...held.get(id), ...changed }));
  }
  const reviewed = goals.map((goal) => ({
    goal,
    choice: { status: "active", motivation: goal.motivation, ...changes.get(goal.id) } as const,
  }));
  const active = reviewed.filter(({ choice }) => choice.status === "active").length;
  const missing = reviewed.filter(({ choice }) => needsWhy(choice)).length;
  const isReady = isHydrated && active <= ACTIVE_GOALS_MAX && missing === 0;
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy || !isReady) {
      return;
    }
    const choices = reviewed.map(({ goal: { id: goalId }, choice }) => ({ goalId, ...choice }));
    start(() => reviewGoalsAction({ choices }));
  }
  return (
    <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
      <Stack className="max-w-prose" gap={1}>
        <p className="text-lg">{t("review.intro", { max: ACTIVE_GOALS_MAX })}</p>
        <p className="text-muted">{t("review.kept")}</p>
      </Stack>
      {reviewed.map(({ goal, choice }) => (
        <ReviewedGoal key={goal.id} goal={goal} choice={choice} busy={busy} onChange={change} />
      ))}
      {problem !== undefined && <Alert>{problem.text}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p role="status">
          <strong>{t("review.activeCount", { count: active, max: ACTIVE_GOALS_MAX })}</strong>{" "}
          {active > ACTIVE_GOALS_MAX && t("review.tooMany", { count: active - ACTIVE_GOALS_MAX })}{" "}
          {missing > 0 && t("review.needWhy", { count: missing })}
        </p>
        <Button busy={busy} disabled={!isReady} type="submit">
          {t("review.save")}
        </Button>
      </div>
    </Stack>
  );
}

export { GoalReview };
