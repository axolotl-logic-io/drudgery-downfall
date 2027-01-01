import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalConsistency } from "@/domain/features/streaks/consistency.ts";
import { DONE_TASK_DAYS } from "@/shared/constants/consistency.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Stack } from "@/web/base/stack.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import { MONITOR_ROW, MonitorItemRow } from "@/web/features/streaks/monitor-item-row.tsx";
import { ShareKey, UnscheduledDot } from "@/web/features/streaks/share-circle.tsx";
import { longWeekdayName, weekdayName } from "@/web/shared/utils/calendar-days.ts";

function GoalMonitor({ goal: { goal, items } }: { readonly goal: GoalConsistency }): JSX.Element {
  const t = useTranslations();
  return (
    <section className="@container rounded-box border border-line-soft bg-surface px-3 py-2">
      <table
        aria-label={t("consistency.itemsOf", { goal: goal.name })}
        className="flex w-full flex-col"
      >
        <thead className="flex flex-col">
          <tr className={mergeClasses(MONITOR_ROW, "text-xs text-muted")}>
            <th className="py-1 font-normal @max-consistency:col-span-full" scope="col">
              <GoalTitle goal={goal} />
            </th>
            {EVERY_DAY.map((day) => (
              <th className="self-end py-1 text-center font-normal" key={day} scope="col">
                <abbr className="no-underline" title={longWeekdayName(day)}>
                  <span className="@max-weekday-names:sr-only">{weekdayName(day)}</span>
                  <span aria-hidden="true" className="hidden @max-weekday-names:inline">
                    {weekdayName(day).slice(0, 1)}
                  </span>
                </abbr>
              </th>
            ))}
            <th
              className="self-end py-1 ps-6 text-start font-normal @max-consistency:ps-2 @max-consistency:text-end"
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
    </section>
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
    <Stack gap={3}>
      {goals.map((goal) => (
        <GoalMonitor goal={goal} key={goal.goal.id} />
      ))}
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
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
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-4 shrink-0 border-t-2 border-primary" />
          {t("consistency.lineKey")}
        </span>
        <span>{t("consistency.note", { days: DONE_TASK_DAYS })}</span>
      </div>
    </Stack>
  );
}

export { ConsistencyMonitor };
