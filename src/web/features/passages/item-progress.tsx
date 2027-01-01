"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useOptimistic } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { Translate } from "@/i18n/translate.ts";
import { isPossibleDay } from "@/rules/features/schedules/schedule.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { Stack } from "@/web/base/stack.tsx";
import type { ItemActionProps } from "@/web/features/passages/item-actions.tsx";
import { AimCircles, AimText } from "@/web/features/schedules/aim-count.tsx";
import type { HabitDays } from "@/web/features/streaks/use-habit-days.ts";
import { longWeekdayOf } from "@/web/shared/utils/calendar-days.ts";

/** Says what today means for a habit, from its schedule and what was done. */
function habitReason(
  t: Translate,
  { days, aimTimes, cadence, timesToday, timesInPeriod }: Task,
  today: LocalDate,
): string {
  if (days.length === 0) {
    return t("schedule.never");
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

/** How close a habit is to its aim, with a button that works as often as someone wants. */
function HabitProgress({
  habit,
  today,
  days: { mark, busy },
}: {
  readonly habit: Task;
  readonly today: LocalDate;
  readonly days: HabitDays;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <Stack gap={2} className="min-w-0 flex-1 basis-72">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
          <AimCircles habit={habit} large={true} />
          <span className="font-heading text-2xl">
            <AimText habit={habit} />
          </span>
        </span>
        <p className="text-muted">{habitReason(t, habit, today)}</p>
      </Stack>
      <Stack gap={2} className="max-w-72">
        <span className="flex flex-wrap items-center gap-2">
          <Button
            icon="plus"
            busy={busy}
            onClick={(): void => {
              mark(today, true);
            }}
          >
            {t("itemPage.didIt")}
          </Button>
          {habit.timesToday > 0 && (
            <Button
              variant="secondary"
              busy={busy}
              onClick={(): void => {
                mark(today, false);
              }}
            >
              {t("itemPage.takeBack")}
            </Button>
          )}
        </span>
        <p className="text-sm text-muted">{t("itemPage.everyTime")}</p>
      </Stack>
    </div>
  );
}

/** The button that checks a task off, beside what the page says about the task. */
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
      <Button
        variant={checkedOff ? "secondary" : "primary"}
        {...(!checkedOff && { icon: "check" })}
        busy={busy}
        onClick={toggle}
      >
        {t(checkedOff ? "itemPage.takeBack" : "itemPage.checkOff")}
      </Button>
      <div className="flex flex-col sm:flex-row sm:gap-3">
        <span className="empty:hidden" aria-live="polite">
          {checkedOff && t("passages.done")}
        </span>
        {children}
      </div>
    </>
  );
}

export { HabitProgress, TaskProgress };
