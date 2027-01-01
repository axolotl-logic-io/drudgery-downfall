"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { GoalHistory, HistoryChanges } from "@/domain/features/goals/goal-history.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import { dayMark } from "@/rules/features/streaks/streaks.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { ActionsMenu, MenuAction } from "@/web/base/actions-menu.tsx";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { SquareMark } from "@/web/features/streaks/habit-square.tsx";
import { formatTally, plainAmount } from "@/web/features/tallies/amount.ts";
import { TallyAmountForm } from "@/web/features/tallies/tally-amount-form.tsx";
import { dayName, dayOfMonth, weekdayOf } from "@/web/shared/utils/calendar-days.ts";

const ROW = "grid grid-cols-week items-center @max-streak-table:grid-cols-streak-compact";
const NAME_CELL =
  "py-2 pe-2 text-start font-normal wrap-anywhere @max-streak-table:col-span-7 @max-streak-table:pb-0";
const DAY_CELL =
  "grid min-h-target place-items-center self-stretch text-sm tabular-nums data-[today=true]:bg-period-current";

interface EditedDay {
  readonly tally: Tally;
  readonly date: LocalDate;
}

interface WeekProps {
  readonly goalId: GoalId;
  readonly today: LocalDate;
  readonly dates: readonly LocalDate[];
  readonly changes: HistoryChanges;
}

function totalOn(days: readonly TallyDay[], date: LocalDate): string {
  return days.find((day) => day.date === date)?.total ?? "0";
}

function ItemRow({
  name,
  dates,
  today,
  children,
}: Pick<WeekProps, "dates" | "today"> & {
  readonly name: ReactNode;
  /** What a day shows. Days that haven't come yet show nothing. */
  readonly children: (date: LocalDate) => ReactNode;
}): JSX.Element {
  return (
    <tr className={mergeClasses(ROW, "border-t border-line-row")}>
      <th className={NAME_CELL} scope="row">
        {name}
      </th>
      {dates.map((date) => (
        <td className={DAY_CELL} data-today={date === today} key={date}>
          {date <= today && children(date)}
        </td>
      ))}
    </tr>
  );
}

function ItemName({
  href,
  icon,
  children,
}: {
  readonly href: ReturnType<typeof goalPath>;
  readonly icon: `list-${"habit" | "tally" | "task" | "essay" | "zotero-collection"}`;
  readonly children: string;
}): JSX.Element {
  return (
    <span className="flex items-start gap-2">
      <Icon name={icon} tone="primary" />
      <TextLink href={href} quiet={true} className="inline-flex min-h-6 min-w-6 items-center">
        {children}
      </TextLink>
    </span>
  );
}

interface SwappedFocus {
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
  readonly keep: () => void;
  readonly release: () => void;
}

/**
 * An empty day and a done one have different buttons. Focus goes from one to
 * the other, also when a refused change brings the first one back.
 */
function useSwappedFocus(): SwappedFocus {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isKeptRef = useRef(false);
  useLayoutEffect(() => {
    if (isKeptRef.current && document.activeElement === document.body) {
      buttonRef.current?.focus();
    }
  });
  return {
    buttonRef,
    keep: (): void => {
      isKeptRef.current = true;
    },
    release: (): void => {
      isKeptRef.current = false;
    },
  };
}

/** A day of a habit. An empty one takes a time at once, and a done one asks which way to go. */
function HabitDay({
  record,
  date,
  today,
  onMark,
}: {
  readonly record: HabitRecord;
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly onMark: HistoryChanges["markHabit"];
}): JSX.Element {
  const t = useTranslations();
  const { id, text } = record.habit;
  const times = timesFrom(record.days, date);
  const label = t("goalHistory.square", { habit: text, day: dayName(date), count: times });
  const square = <SquareMark mark={dayMark(record, date, today)} times={times} />;
  const { buttonRef, keep, release } = useSwappedFocus();
  const button = {
    ref: buttonRef,
    "aria-label": label,
    className: "group/task grid min-h-target place-items-center",
    variant: "cell",
    onBlur: release,
  } as const;
  function change(done: boolean): void {
    keep();
    onMark(id, date, done);
  }
  if (times === 0) {
    return (
      <Button
        {...button}
        onClick={(): void => {
          change(true);
        }}
      >
        {square}
      </Button>
    );
  }
  return (
    <ActionsMenu label={label} trigger={<Button {...button}>{square}</Button>}>
      <MenuAction
        icon="plus"
        onSelect={(): void => {
          change(true);
        }}
      >
        {t("goalHistory.addTime")}
      </MenuAction>
      <MenuAction
        icon="minus"
        onSelect={(): void => {
          change(false);
        }}
      >
        {t("goalHistory.takeTime")}
      </MenuAction>
    </ActionsMenu>
  );
}

/** What was done on each day of one week, with a row for each item. */
function HistoryWeekTable({
  label,
  goalId,
  today,
  dates,
  habits,
  tallies,
  writing,
  changes,
}: WeekProps &
  Pick<GoalHistory, "habits" | "tallies" | "writing"> & {
    readonly label: string;
  }): JSX.Element {
  const t = useTranslations();
  const [edited, setEdited] = useState<EditedDay | undefined>();
  const editedRef = useRef<HTMLButtonElement>(null);
  const week = { dates, today };
  return (
    <div className="@container flex flex-col gap-3">
      <table aria-label={label} className="flex w-full flex-col">
        <thead className="flex flex-col">
          <tr className={mergeClasses(ROW, "items-end text-xs text-muted")}>
            <th className={mergeClasses(NAME_CELL, "py-1 @max-streak-table:sr-only")} scope="col">
              {t("goalHistory.item")}
            </th>
            {dates.map((date) => (
              <th
                className="flex flex-col items-center py-1 leading-tight font-normal data-[today=true]:bg-period-current data-[today=true]:font-bold data-[today=true]:text-foreground"
                data-today={date === today}
                key={date}
                scope="col"
              >
                <span>{weekdayOf(date)}</span>
                <span>{dayOfMonth(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="flex flex-col">
          {habits.map((record) => (
            <ItemRow
              {...week}
              key={record.habit.id}
              name={
                <ItemName href={goalPath(goalId, record.habit.id)} icon="list-habit">
                  {record.habit.text}
                </ItemName>
              }
            >
              {(date): JSX.Element => (
                <HabitDay record={record} date={date} today={today} onMark={changes.markHabit} />
              )}
            </ItemRow>
          ))}
          {tallies.map((tally) => (
            <ItemRow
              {...week}
              key={tally.id}
              name={
                <ItemName href={goalPath(goalId, tally.id)} icon="list-tally">
                  {tally.text}
                </ItemName>
              }
            >
              {(date): JSX.Element => {
                const total = formatTally(totalOn(tally.days, date));
                const day = dayName(date);
                return (
                  <Button
                    aria-label={t("goalHistory.changeAmount", { item: tally.text, day, total })}
                    className="grid min-h-target place-items-center usable:hover:underline"
                    variant="cell"
                    onClick={({ currentTarget }): void => {
                      editedRef.current = currentTarget;
                      setEdited({ tally, date });
                    }}
                  >
                    {total}
                  </Button>
                );
              }}
            </ItemRow>
          ))}
          {writing.map(({ passage, days }) => (
            <ItemRow
              {...week}
              key={passage.id}
              name={
                <ItemName href={goalPath(goalId, passage.id)} icon={`list-${passage.type}`}>
                  {passageName(t, passage)}
                </ItemName>
              }
            >
              {(date): JSX.Element => (
                <span className="text-muted">{formatTally(totalOn(days, date))}</span>
              )}
            </ItemRow>
          ))}
        </tbody>
      </table>
      {edited !== undefined && (
        <TallyAmountForm
          key={`${edited.tally.id}:${edited.date}`}
          label={t("goalHistory.totalOn", {
            tally: edited.tally.text,
            day: dayName(edited.date),
          })}
          submit={t("goalHistory.save")}
          initial={plainAmount(totalOn(edited.tally.days, edited.date))}
          disabled={false}
          onSave={(total): void => {
            changes.setTally(edited.tally.id, edited.date, total);
          }}
          onClose={(): void => {
            setEdited(undefined);
            editedRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

export { HistoryWeekTable };
