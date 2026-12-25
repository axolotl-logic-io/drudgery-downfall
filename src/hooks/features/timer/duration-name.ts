import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import type { Translate } from "@/i18n/translate.ts";

function durationName(t: Translate, minutes: number): string {
  const hours = minutes / MINUTES_PER_HOUR;
  return Number.isInteger(hours)
    ? t("timer.wholeHours", { minutes, hours })
    : t("timer.minutes", { minutes });
}

export { durationName };
