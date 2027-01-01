import type { Goal } from "@/domain/features/goals/goal.ts";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalReactivation } from "@/web/features/goals/goal-reactivation.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

function goalOverviewBreadcrumb(goal: Goal): Breadcrumb {
  const { id, name, status, sharing } = goal;
  if (status === "active" && sharing.kind === "private") {
    return { label: name };
  }
  return {
    label: name,
    details: (
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted">
        <GoalMarks goal={goal} />
      </p>
    ),
    action: status !== "active" && <GoalReactivation key={id} goalId={id} status={status} />,
  };
}

export { goalOverviewBreadcrumb };
