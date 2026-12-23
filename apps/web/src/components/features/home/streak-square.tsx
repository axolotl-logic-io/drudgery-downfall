"use client";

import { type ComponentProps, type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { CheckSquare } from "@/components/base/check-square.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { periodName } from "@/components/features/home/calendar-days.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type {
  Cadence,
  DayMark,
  MarkChange,
} from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

// The marks a square can be checked or unchecked on: every period up to the
// quest's current one, before the task was added too.
const CHECKABLE: ReadonlySet<DayMark> = new Set([
  "done",
  "missed",
  "pending",
  "unadded",
]);
const STREAK_MARK_STYLE: Record<
  DayMark,
  ComponentProps<typeof CheckSquare>["mark"]
> = {
  done: "checked",
  missed: "unchecked",
  pending: "pending",
  unadded: "unadded",
  untracked: "untracked",
};

// One task's square in one period, named by its first date. A period up
// to the quest's current one, before the task was added too, is a button
// that checks it, or unchecks it, there and then; a later period only
// shows its mark.
function StreakSquare({
  questId,
  number,
  text,
  cadence,
  date,
  mark,
  current,
  onMark,
}: {
  readonly questId: GrimoireId;
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly date: LocalDate;
  readonly mark: DayMark;
  readonly current: boolean;
  readonly onMark: (
    change: MarkChange & { readonly questId: GrimoireId },
  ) => void;
}): JSX.Element {
  const isDone = mark === "done";
  const toggle = useCallback((): void => {
    onMark({ questId, number, date, done: !isDone });
  }, [onMark, questId, number, date, isDone]);
  const period = periodName(cadence, date);
  let square = (
    <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
      <span className="sr-only">{HOME_COPY.period(period, mark)}</span>
    </CheckSquare>
  );
  if (CHECKABLE.has(mark)) {
    square = (
      <Button
        aria-label={HOME_COPY.square(text, period)}
        variant="cell"
        pressed={isDone}
        onClick={toggle}
      >
        <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
          {isDone && <Icon name="check" />}
        </CheckSquare>
      </Button>
    );
  }
  return (
    <td
      className="grid place-items-center self-stretch data-[current=true]:bg-period-current @max-streak-table:row-start-2"
      data-current={current}
    >
      {square}
    </td>
  );
}

export { StreakSquare };
