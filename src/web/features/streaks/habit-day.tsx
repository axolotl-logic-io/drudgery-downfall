"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, type RefObject, useLayoutEffect, useRef } from "react";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { DayMark } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import { dayMark } from "@/rules/features/streaks/streaks.ts";
import { ActionsMenu, MenuAction } from "@/web/base/actions-menu.tsx";
import { Button } from "@/web/base/button.tsx";
import { CheckSquare } from "@/web/base/check-square.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

const SQUARES: Record<
  Exclude<DayMark, "unscheduled">,
  ComponentProps<typeof CheckSquare>["mark"]
> = {
  done: "checked",
  missed: "unchecked",
  pending: "pending",
  unadded: "unadded",
};

/**
 * How many times a habit was done on a day. A dot is a day that isn't one of
 * its days. Today keeps its box even then, because it's the day people select most.
 */
function SquareMark({
  mark,
  times,
  isToday,
}: {
  readonly mark: DayMark;
  readonly times: number;
  readonly isToday: boolean;
}): JSX.Element {
  if (mark === "unscheduled") {
    return (
      <CheckSquare mark={isToday ? "pending" : "unscheduled"}>
        <span className="size-1.5 rounded-full bg-muted" />
      </CheckSquare>
    );
  }
  return <CheckSquare mark={SQUARES[mark]}>{times > 0 && formatCount(times)}</CheckSquare>;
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

/**
 * A day of a habit. A done one asks which way to go. An empty one takes a time
 * at once, unless it asks first too.
 */
function HabitDay({
  record,
  date,
  today,
  asksFirst = false,
  onMark,
}: {
  readonly record: HabitRecord;
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly asksFirst?: boolean;
  /** Adds a time to the day, or takes one back. */
  readonly onMark: (done: boolean) => void;
}): JSX.Element {
  const t = useTranslations();
  const { text } = record.habit;
  const times = timesFrom(record.days, date);
  const label = t("goalHistory.square", { habit: text, day: dayName(date), count: times });
  const square = (
    <SquareMark mark={dayMark(record, date, today)} times={times} isToday={date === today} />
  );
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
    onMark(done);
  }
  const isEmpty = times === 0;
  if (isEmpty && !asksFirst) {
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
        disabled={isEmpty}
        onSelect={(): void => {
          change(false);
        }}
      >
        {t("goalHistory.takeTime")}
      </MenuAction>
    </ActionsMenu>
  );
}

export { HabitDay };
