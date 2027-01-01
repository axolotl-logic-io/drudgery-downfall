import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";

type CountedHabit = Pick<Task, "aimTimes" | "cadence" | "timesInPeriod">;

/** With more circles than this, the number is easier to read. */
const MOST_CIRCLES = 7;

/** Each time the aim asks for, counted from one. */
function timesOf(aimTimes: number): number[] {
  return Array.from({ length: aimTimes }, (_, place) => place + 1);
}

/** One circle for each time in the aim, filled in for each time that it was done. */
function AimCircles({
  habit: { aimTimes, timesInPeriod },
  large = false,
}: {
  readonly habit: CountedHabit;
  readonly large?: boolean;
}): JSX.Element | undefined {
  const t = useTranslations();
  const extra = timesInPeriod - aimTimes;
  if (aimTimes > MOST_CIRCLES) {
    return undefined;
  }
  return (
    <span
      aria-hidden="true"
      className={mergeClasses("inline-flex shrink-0 items-center gap-1", large && "gap-1.5")}
    >
      {timesOf(aimTimes).map((time) => (
        <span
          key={time}
          className={mergeClasses(
            "size-2.5 rounded-full border border-line",
            large && "size-6.5",
            time <= timesInPeriod && "border-primary bg-primary",
          )}
        />
      ))}
      {extra > 0 && (
        <span
          className={mergeClasses(
            "text-xs font-semibold text-primary",
            large && "ps-1 text-xl leading-none",
          )}
        >
          {t("schedule.extra", { count: extra })}
        </span>
      )}
    </span>
  );
}

/** Such as "2 of 3 this week", or "4 this week" past the aim. */
function AimText({
  habit: { aimTimes, cadence, timesInPeriod },
}: {
  readonly habit: CountedHabit;
}): string {
  const t = useTranslations();
  return timesInPeriod > aimTimes
    ? t(`schedule.countPast.${cadence}`, { times: timesInPeriod })
    : t(`schedule.count.${cadence}`, { times: timesInPeriod, aim: aimTimes });
}

function AimCount({
  habit,
  layout = "row",
}: {
  readonly habit: CountedHabit;
  /** "stack" puts the text under the circles in a wide table, and "fit" does so on a narrow screen. */
  readonly layout?: "row" | "stack" | "fit";
}): JSX.Element {
  return (
    <span
      className={mergeClasses(
        "inline-flex shrink-0 items-center gap-2 text-xs text-foreground tabular-nums",
        layout === "stack" && "@goal-habits:flex-col @goal-habits:items-start @goal-habits:gap-1",
        layout === "fit" &&
          "max-sm:max-w-18 max-sm:flex-col max-sm:items-end max-sm:gap-1 max-sm:text-end",
      )}
    >
      <AimCircles habit={habit} />
      <AimText habit={habit} />
    </span>
  );
}

export { AimCircles, AimCount, AimText };
