import Link from "next/link";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Translate } from "@/i18n/translate.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalSettings } from "@/web/features/goals/goal-settings.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

function goalOverviewBreadcrumb(t: Translate, goal: Goal): Breadcrumb {
  const details: Breadcrumb["details"] =
    goal.status !== "active" || goal.sharing.kind !== "private" ? (
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted">
        <GoalMarks goal={goal} />
      </p>
    ) : null;
  return {
    label: goal.name,
    details,
    action: (
      <GoalSettings
        key={goal.id}
        goal={goal}
        membersLink={
          <Link
            href={goalPath(goal.id, "members")}
            {...buttonAppearance({
              variant: "icon",
              label: t("goalMembers.heading"),
            })}
          >
            <Icon name="people" size="choice" />
          </Link>
        }
      />
    ),
  };
}

export { goalOverviewBreadcrumb };
