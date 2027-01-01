import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Aim, Schedule } from "@/domain/features/schedules/schedule.ts";
import type { Translate } from "@/i18n/translate.ts";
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

/** Such as "Once a day" or "3 times a week". */
function aimText(t: Translate, { times, cadence }: Aim): string {
  return t("schedule.aim", { times, period: t(`schedule.per.${cadence}`) });
}

/** Says on which days the item is in the Inbox, and until when. */
function inboxText(t: Translate, kind: PassageKind, { days, aim }: Schedule): string {
  if (days.length === 0) {
    return t("schedule.never");
  }
  const isEveryDay = days.length === DAYS_PER_WEEK;
  const shown = isEveryDay ? t("schedule.everyDay") : DAY_SENTENCE.format(days.map(weekdayName));
  if (kind === "task") {
    return isEveryDay ? t("schedule.staysNow") : t("schedule.stays", { days: shown });
  }
  const until =
    kind === "habit" && aim !== undefined
      ? t(`schedule.untilAim.${aim.cadence}`, { times: aim.times })
      : t(`schedule.until.${kind}`);
  return t("schedule.shows", { days: shown, until });
}

export { aimText, daysText, inboxText };
