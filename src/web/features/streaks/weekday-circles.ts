import type {
  ItemConsistency,
  TaskConsistency,
  WeekdayShare,
} from "@/domain/features/streaks/consistency.ts";
import type { Translate } from "@/i18n/translate.ts";
import { weekdayNumber } from "@/rules/features/schedules/schedule.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { longWeekdayName } from "@/web/shared/utils/calendar-days.ts";

interface WeekdayCircle {
  readonly share: WeekdayShare;
  readonly label: string;
}

/** The seven circles of an item that someone works on more than once. */
function shareCircles(
  t: Translate,
  { name, weekdays }: Pick<ItemConsistency, "name" | "weekdays">,
): readonly WeekdayCircle[] {
  return weekdays.map((share, place) => {
    const words = { item: name, weekday: longWeekdayName(place + 1) };
    const label =
      share.scheduled || share.done > 0
        ? t("consistency.circle", { ...words, done: share.done, of: share.of })
        : t("consistency.unscheduled", words);
    return { share, label };
  });
}

/** A task's circles show the days that it is planned for, and the day it was done. */
function taskCircles(
  t: Translate,
  { name, days, doneOn }: TaskConsistency,
): readonly WeekdayCircle[] {
  const doneDay = doneOn === null ? undefined : weekdayNumber(doneOn);
  return EVERY_DAY.map((day) => {
    const words = { item: name, weekday: longWeekdayName(day) };
    const scheduled = days.includes(day);
    if (day === doneDay) {
      return { share: { done: 1, of: 1, scheduled }, label: t("consistency.taskDone", words) };
    }
    return {
      share: { done: 0, of: 1, scheduled },
      label: t(scheduled ? "consistency.taskPlanned" : "consistency.unscheduled", words),
    };
  });
}

export { shareCircles, taskCircles };
