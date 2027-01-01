"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { DayMark } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { Button } from "@/web/base/button.tsx";
import { CheckSquare } from "@/web/base/check-square.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

const SQUARES: Record<DayMark, ComponentProps<typeof CheckSquare>["mark"]> = {
  done: "checked",
  missed: "unchecked",
  pending: "pending",
  unadded: "unadded",
  unscheduled: "unscheduled",
};

/** What one day of a habit looks like: a check, or how many times if more than one. */
function SquareMark({
  mark,
  times,
}: {
  readonly mark: DayMark;
  readonly times: number;
}): JSX.Element {
  let content: JSX.Element | string | undefined;
  if (mark === "unscheduled") {
    content = <span className="size-1.5 rounded-full bg-muted" />;
  } else if (times === 1) {
    content = <Icon name="check" />;
  } else if (times > 1) {
    content = formatCount(times);
  }
  return <CheckSquare mark={SQUARES[mark]}>{content}</CheckSquare>;
}

/** One day of a habit. Selecting it adds a time, on any day. */
function HabitSquare({
  text,
  date,
  mark,
  times,
  onAdd,
}: {
  readonly text: string;
  readonly date: LocalDate;
  readonly mark: DayMark;
  readonly times: number;
  readonly onAdd: (date: LocalDate) => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Button
      aria-label={t("home.square", { habit: text, day: dayName(date), count: times })}
      className="group/task grid min-h-target place-items-center"
      variant="cell"
      onClick={(): void => {
        onAdd(date);
      }}
    >
      <SquareMark mark={mark} times={times} />
    </Button>
  );
}

export { HabitSquare, SquareMark };
