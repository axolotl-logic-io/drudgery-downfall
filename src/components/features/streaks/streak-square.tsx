"use client";

import type { ComponentProps, JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { CheckSquare } from "@/components/base/check-square.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { periodName } from "@/components/features/streaks/period-name.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type {
  Cadence,
  DayMark,
  MarkChange,
} from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

// The marks a square can be checked or unchecked on: every period up to the
// grimoire's current one, before the task repeated too.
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

// One task's square in one period, named by its first date. A period up to the
// grimoire's current one, before the task repeated too, is a button that
// checks it, or unchecks it, there and then; a later period only shows its
// mark.
function StreakSquare({
  grimoireId,
  number,
  text,
  cadence,
  date,
  mark,
  current,
  onMark,
}: {
  readonly grimoireId: GrimoireId;
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly date: LocalDate;
  readonly mark: DayMark;
  readonly current: boolean;
  readonly onMark: (
    change: MarkChange & { readonly grimoireId: GrimoireId },
  ) => void;
}): JSX.Element {
  const isDone = mark === "done";
  function toggle(): void {
    onMark({ grimoireId, number, date, done: !isDone });
  }
  const period = periodName(cadence, date);
  let square = (
    <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
      <span className="sr-only">{HOME_COPY.period(period, mark)}</span>
    </CheckSquare>
  );
  if (CHECKABLE.has(mark)) {
    const name =
      mark === "unadded" ? HOME_COPY.unaddedSquare : HOME_COPY.square;
    square = (
      <Button
        aria-label={name(text, period)}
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
