import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalSummary } from "@/domain/features/home/goal-summary.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Stack } from "@/web/base/stack.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";

function GoalsWidget({ goals }: { readonly goals: readonly GoalSummary[] }): JSX.Element {
  const t = useTranslations();
  if (goals.length === 0) {
    return (
      <p className="m-0 text-muted">
        {t.rich("goalsWidget.none", {
          goals: (chunks) => <TextLink href={GOALS_PATH}>{chunks}</TextLink>,
          showHidden: t("goalsPage.showHidden"),
          start: (chunks) => <TextLink href={NEW_GOAL_PATH}>{chunks}</TextLink>,
        })}
      </p>
    );
  }
  return (
    <Stack as="ul" gap={3} className="m-0 list-none p-0">
      {goals.map((goal) => (
        <li key={goal.id} className="grid grid-cols-row-leading gap-x-2.5">
          <GoalSeal goal={goal} />
          <div className="min-w-0">
            <TextLink
              href={goalPath(goal.id)}
              className="inline-flex min-h-6 min-w-6 items-center wrap-anywhere"
            >
              {goal.name}
            </TextLink>
            {goal.motivation !== null && (
              <p className="m-0 text-sm text-muted wrap-anywhere">{goal.motivation}</p>
            )}
            <p className="m-0 text-sm text-muted">
              {t("goalsWidget.activeDays", { count: goal.activeDays, days: DAYS_PER_WEEK })}
            </p>
          </div>
        </li>
      ))}
    </Stack>
  );
}

export { GoalsWidget };
