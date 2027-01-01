import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalConsistency } from "@/domain/features/streaks/consistency.ts";
import { DONE_TASK_DAYS } from "@/shared/constants/consistency.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Stack } from "@/web/base/stack.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import {
  MONITOR_AVERAGE,
  MONITOR_DAY,
  MONITOR_NAME,
  MONITOR_ROW,
  MonitorItemRow,
} from "@/web/features/streaks/monitor-item-row.tsx";
import { ShareKey, UnscheduledDot } from "@/web/features/streaks/share-circle.tsx";
import { longWeekdayName, weekdayName } from "@/web/shared/utils/calendar-days.ts";

function GoalItems({ goal: { goal, items } }: { readonly goal: GoalConsistency }): JSX.Element {
  const t = useTranslations();
  return (
    <table
      aria-label={t("consistency.itemsOf", { goal: goal.name })}
      className="flex w-full flex-col"
    >
      <thead className="flex flex-col">
        <tr className={mergeClasses(MONITOR_ROW, "items-end")}>
          <th className={mergeClasses(MONITOR_NAME, "py-1")} scope="col">
            <GoalTitle goal={goal} />
          </th>
          {EVERY_DAY.map((day) => (
            <th
              className={mergeClasses(
                MONITOR_DAY,
                "py-1 text-center text-xs font-normal text-muted",
              )}
              key={day}
              scope="col"
            >
              <abbr className="no-underline" title={longWeekdayName(day)}>
                {weekdayName(day)}
              </abbr>
            </th>
          ))}
          <th
            className={mergeClasses(MONITOR_AVERAGE, "py-1 text-xs font-normal text-muted")}
            scope="col"
          >
            {t("consistency.average")}
          </th>
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {items.map((item) => (
          <MonitorItemRow goalId={goal.id} item={item} key={item.id} />
        ))}
      </tbody>
    </table>
  );
}

/** Every item of every active goal, with how often someone worked on it. */
function ConsistencyMonitor({
  goals,
}: {
  readonly goals: readonly GoalConsistency[];
}): JSX.Element {
  const t = useTranslations();
  if (goals.length === 0) {
    return <EmptyText>{t("consistency.noItems")}</EmptyText>;
  }
  return (
    <Stack gap={4} className="@container">
      {goals.map((goal) => (
        <GoalItems goal={goal} key={goal.goal.id} />
      ))}
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-2">
          {t("consistency.never")}
          <ShareKey />
          {t("consistency.everyTime")}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="grid">
            <UnscheduledDot />
          </span>
          {t("consistency.unscheduledKey")}
        </span>
        <span>{t("consistency.note", { days: DONE_TASK_DAYS })}</span>
      </div>
    </Stack>
  );
}

export { ConsistencyMonitor };
