"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { GoalItems } from "@/rules/features/inbox/inbox.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import {
  SUGGESTIONS_ROW,
  type SuggestionHandlers,
  SuggestionRow,
} from "@/web/features/inbox/suggestion-row.tsx";
import { DAY_COLUMN, DayHeading } from "@/web/features/streaks/day-heading.tsx";

function DayHeadings({ today }: { readonly today: LocalDate }): JSX.Element {
  return (
    <>
      {datesUpTo(today, STREAK_TABLE_DAYS).map((date) => (
        <DayHeading date={date} isToday={date === today} key={date} />
      ))}
    </>
  );
}

/** A goal's name above its items. A long name goes on over the columns of the days. */
function GoalRow({ goal }: Pick<GoalItems, "goal">): JSX.Element {
  return (
    <tr className={SUGGESTIONS_ROW}>
      <th
        className="col-span-full grid grid-cols-subgrid font-normal"
        colSpan={STREAK_TABLE_DAYS + 2}
        scope="rowgroup"
      >
        <span
          aria-hidden="true"
          className={mergeClasses(DAY_COLUMN, "row-start-1 -col-start-3")}
          data-today={true}
        />
        <span className="relative col-span-full row-start-1 pt-5 pb-2">
          <GoalTitle goal={goal} />
        </span>
      </th>
    </tr>
  );
}

/** The same with the goal's own days, for a goal where it's another day than in the first one. */
function GoalRowWithDays({ goal, today }: Pick<GoalItems, "goal" | "today">): JSX.Element {
  return (
    <tr className={mergeClasses(SUGGESTIONS_ROW, "items-end")}>
      <th className="pt-5 pe-3 pb-2 font-normal" scope="rowgroup">
        <GoalTitle goal={goal} />
      </th>
      <DayHeadings today={today} />
      <td />
    </tr>
  );
}

/**
 * Each goal's items with their last seven days. All the goals share the days at
 * the top, unless the owner of one is in a time zone where it's another day.
 */
function SuggestionsTable({
  goals,
  today,
  ...handlers
}: SuggestionHandlers & {
  readonly goals: readonly GoalItems[];
  /** The last of the days at the top. */
  readonly today: LocalDate;
}): JSX.Element {
  const t = useTranslations();
  return (
    <table aria-label={t("home.widgets.inbox.name")} className="flex w-full flex-col">
      <thead className="flex flex-col">
        <tr className={mergeClasses(SUGGESTIONS_ROW, "items-end")}>
          <th className="font-normal" scope="col">
            <span className="sr-only">{t("habitWords.task")}</span>
          </th>
          <DayHeadings today={today} />
          <td />
        </tr>
      </thead>
      {goals.map(({ goal, today: goalToday, items }) => (
        <tbody className="flex flex-col" key={goal.id}>
          {goalToday === today ? (
            <GoalRow goal={goal} />
          ) : (
            <GoalRowWithDays goal={goal} today={goalToday} />
          )}
          {items.map((item) => (
            <SuggestionRow {...handlers} item={item} key={item.id} />
          ))}
        </tbody>
      ))}
    </table>
  );
}

export { SuggestionsTable };
