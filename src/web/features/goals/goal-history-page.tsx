"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import type { GoalHistory, HistoryChanges } from "@/domain/features/goals/goal-history.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { addDays, datesUpTo } from "@/shared/local-date.ts";
import { Button } from "@/web/base/button.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { FinishedTasks } from "@/web/features/goals/finished-tasks.tsx";
import { HistoryWeekTable } from "@/web/features/goals/history-week-table.tsx";
import { useFinishedFocus } from "@/web/features/goals/use-finished-focus.ts";
import { dayOfMonth, monthOf } from "@/web/shared/utils/calendar-days.ts";

const WEEKS_AT_FIRST = 4;

function shortDate(date: LocalDate): string {
  return `${monthOf(date)} ${dayOfMonth(date)}`;
}

/** The earliest date with something on it. */
function firstDate({ habits, tallies, writing, finished }: GoalHistory): LocalDate | undefined {
  const dates = [
    ...habits.flatMap(({ since, days }) => [since, ...days.map(({ date }) => date)]),
    ...[...tallies, ...writing].flatMap(({ days }) => days.map(({ date }) => date)),
    ...finished.map(({ finishedOn }) => finishedOn),
  ];
  return dates.toSorted((one, other) => one.localeCompare(other))[0];
}

/** The Mondays of the weeks from this one back to the one with `first`. */
function weekStarts(first: LocalDate, today: LocalDate): LocalDate[] {
  const starts: LocalDate[] = [];
  const earliest = periodOf(first, "weekly");
  for (
    let start = periodOf(today, "weekly");
    start >= earliest;
    start = addPeriods(start, "weekly", -1)
  ) {
    starts.push(start);
  }
  return starts;
}

function hasBegun(days: readonly { readonly date: LocalDate }[], last: LocalDate): boolean {
  return days.some(({ date }) => date <= last);
}

function HistoryWeek({
  history: { goalId, today, habits, tallies, writing, finished },
  start,
  changes,
}: {
  readonly history: GoalHistory;
  readonly start: LocalDate;
  readonly changes: HistoryChanges;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const last = addDays(start, DAYS_PER_WEEK - 1);
  const week: string = t("goalHistory.week", { first: shortDate(start), last: shortDate(last) });
  const isThisWeek = today <= last;
  // A habit or tally has a row from its first week on, so that someone can fill in a day they missed.
  const shown = {
    habits: habits.filter(({ since, days }) => since <= last || hasBegun(days, last)),
    tallies: tallies.filter(({ days }) => hasBegun(days, last)),
    // Nobody can fill in these days here, so a week without any has no row.
    writing: writing.filter(({ days }) => days.some(({ date }) => date >= start && date <= last)),
  };
  const tasks = finished
    .filter(({ finishedOn }) => finishedOn >= start && finishedOn <= last)
    .toSorted((one, other) => other.finishedOn.localeCompare(one.finishedOn));
  const hasRows = Object.values(shown).some((rows) => rows.length > 0);
  return (
    <Stack as="section" gap={3} aria-labelledby={headingId}>
      <SectionHead
        id={headingId}
        title={isThisWeek ? t("goalHistory.thisWeek") : week}
        detail={isThisWeek ? week : undefined}
      />
      {hasRows && (
        <HistoryWeekTable
          {...shown}
          label={t("goalHistory.weekOf", { week })}
          goalId={goalId}
          today={today}
          dates={datesUpTo(last, DAYS_PER_WEEK)}
          changes={changes}
        />
      )}
      {tasks.length > 0 && (
        <FinishedTasks goalId={goalId} tasks={tasks} today={today} changes={changes} />
      )}
    </Stack>
  );
}

/** What was done for a goal, week by week, with ways to correct it. */
function GoalHistoryPage({
  history,
  changes,
}: {
  readonly history: GoalHistory;
  readonly changes: HistoryChanges;
}): JSX.Element {
  const t = useTranslations();
  const [weekCount, setWeekCount] = useState(WEEKS_AT_FIRST);
  const first = firstDate(history);
  const starts = first === undefined ? [] : weekStarts(first, history.today);
  const { pageRef, follow } = useFinishedFocus();
  const followed: HistoryChanges = {
    ...changes,
    finishOn: (id, date): void => {
      follow(id);
      changes.finishOn(id, date);
    },
    putBack: (id): void => {
      follow(id);
      changes.putBack(id);
    },
  };
  return (
    <div ref={pageRef} tabIndex={-1}>
      <PageWorkspace inset="padded">
        {starts.length === 0 ? (
          <EmptyText>{t("goalHistory.empty")}</EmptyText>
        ) : (
          <p className="text-sm text-muted">{t("goalHistory.intro")}</p>
        )}
        {starts.slice(0, weekCount).map((start) => (
          <HistoryWeek key={start} history={history} start={start} changes={followed} />
        ))}
        {starts.length > weekCount && (
          <Button
            variant="secondary"
            className="self-center"
            onClick={(): void => {
              setWeekCount((count) => count + WEEKS_AT_FIRST);
            }}
          >
            {t("goalHistory.earlier")}
          </Button>
        )}
      </PageWorkspace>
    </div>
  );
}

export { GoalHistoryPage };
