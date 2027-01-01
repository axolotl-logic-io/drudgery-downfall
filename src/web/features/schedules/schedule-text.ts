import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import type { Translate } from "@/i18n/translate.ts";
import { FIRST_AIM } from "@/shared/constants/schedules.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { weekdayName } from "@/web/shared/utils/calendar-days.ts";

const SHORTEST_RANGE = 3;

const DAY_LIST = new Intl.ListFormat("en", { type: "unit" });
const DAY_SENTENCE = new Intl.ListFormat("en", { type: "conjunction" });

/** Such as "Any day", "Mon to Fri" or "Mon, Tue, Thu". */
function daysText(t: Translate, days: readonly number[]): string {
  const [first] = days;
  const last = days.at(-1);
  if (first === undefined || last === undefined) {
    return t("schedule.noDays");
  }
  if (days.length === DAYS_PER_WEEK) {
    return t("schedule.anyDay");
  }
  if (days.length >= SHORTEST_RANGE && last - first === days.length - 1) {
    return t("schedule.range", { first: weekdayName(first), last: weekdayName(last) });
  }
  return DAY_LIST.format(days.map(weekdayName));
}

/** Says on which days the item is due, or in the Inbox, and until when. Only a habit has an aim. */
function inboxText(t: Translate, kind: PassageKind, { days, aim }: Schedule): string {
  const isHabit = kind === "habit";
  if (days.length === 0) {
    return isHabit ? t("schedule.neverDue") : t("schedule.never");
  }
  const shown =
    days.length === DAYS_PER_WEEK
      ? t("schedule.everyDay")
      : DAY_SENTENCE.format(days.map(weekdayName));
  if (isHabit) {
    const { times, cadence } = aim ?? FIRST_AIM;
    return t("schedule.due", { days: shown, until: t(`schedule.untilAim.${cadence}`, { times }) });
  }
  return t("schedule.shows", { days: shown, until: t(`schedule.until.${kind}`) });
}

export { daysText, inboxText };
