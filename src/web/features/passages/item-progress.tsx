"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useOptimistic } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { Translate } from "@/i18n/translate.ts";
import { isPossibleDay } from "@/rules/features/schedules/schedule.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Stack } from "@/web/base/stack.tsx";
import type { ItemActionProps } from "@/web/features/passages/item-actions.tsx";
import { AimCircles, AimText } from "@/web/features/schedules/aim-count.tsx";
import { TimeCounter } from "@/web/features/schedules/time-counter.tsx";
import type { MarkDay } from "@/web/features/streaks/use-habit-days.ts";
import { longWeekdayOf } from "@/web/shared/utils/calendar-days.ts";

/** One row that wraps only when it runs out of width. */
const ACTION_ROW = "flex flex-wrap items-center gap-2";

/** Says what today means for a habit, from its schedule and what was done. */
function habitReason(
  t: Translate,
  { days, aimTimes, cadence, timesToday, timesInPeriod }: Task,
  today: LocalDate,
): string {
  if (days.length === 0) {
    return t("schedule.neverDue");
  }
  if (timesInPeriod >= aimTimes) {
    return t(`itemPage.aimMet.${cadence}`);
  }
  const weekday = longWeekdayOf(today);
  if (!isPossibleDay(days, today)) {
    return t("itemPage.otherDay", { weekday });
  }
  return cadence !== "daily" && timesToday > 0
    ? t("itemPage.doneToday")
    : t("itemPage.stillDue", { weekday });
}

/**
 * How close a habit is to its aim, and a row with today's count and the other
 * actions. The texts that change with the count keep their room, so the row stays in place.
 */
function HabitProgress({
  habit,
  today,
  mark,
  children,
}: {
  readonly habit: Task;
  readonly today: LocalDate;
  readonly mark: MarkDay;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <Stack gap={2}>
        <span className="flex items-center gap-x-4 gap-y-2 max-lg:flex-col max-lg:items-start">
          <AimCircles habit={habit} large={true} />
          <span className="font-heading text-2xl">
            <AimText habit={habit} />
          </span>
        </span>
        <p className="text-muted max-lg:min-h-[2lh]">{habitReason(t, habit, today)}</p>
      </Stack>
      <div className={ACTION_ROW}>
        <TimeCounter
          habit={habit}
          onChange={(done): void => {
            mark(today, done);
          }}
        />
        {children}
      </div>
      <p className="text-sm text-muted">{t("itemPage.everyTime")}</p>
    </>
  );
}

const TASK_BUTTON = [
  { name: "checkOff", icon: "check", isDone: false },
  { name: "takeBack", icon: "undo", isDone: true },
] as const;

/** Whether a task is done, and a row with the button that changes that and the other actions. */
function TaskProgress({
  item,
  passage,
  changes: { runOn, busy },
  children,
}: ItemActionProps & { readonly children: ReactNode }): JSX.Element {
  const t = useTranslations();
  const [checkedOff, showCheckedOff] = useOptimistic(item.checkedOff);
  function toggle(): void {
    const change = { kind: "check", id: item.id, checkedOff: !checkedOff } as const;
    reportAsyncEventFailure(
      runOn(passage.id, change, {
        show: () => {
          showCheckedOff(change.checkedOff);
        },
      }),
    );
  }
  return (
    <>
      <p className="font-heading text-2xl" aria-live="polite">
        {t("itemPage.state", { done: String(checkedOff) })}
      </p>
      <div className={ACTION_ROW}>
        <Button variant={checkedOff ? "secondary" : "primary"} busy={busy} onClick={toggle}>
          {/* Both labels share one place, so the button is as wide with either. */}
          <span className="grid">
            {TASK_BUTTON.map(({ name, icon, isDone }) => (
              <span
                key={name}
                aria-hidden={checkedOff !== isDone}
                className="col-start-1 row-start-1 flex items-center justify-center gap-2 aria-hidden:invisible"
              >
                <Icon name={icon} />
                {t(`itemPage.${name}`)}
              </span>
            ))}
          </span>
        </Button>
        {children}
      </div>
    </>
  );
}

export { HabitProgress, TaskProgress };
