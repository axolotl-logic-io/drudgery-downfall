// The browser's own date, for marking Today in Home's tables. Only client
// components can use it, so it stays apart from calendar-days.ts, which the
// server uses too.

import type { Clock } from "@/domain/shared/clock.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { systemNow } from "@/util/shared/clock.ts";
import { localDate } from "@/util/shared/local-date.ts";

function browserToday(clock: Clock): LocalDate {
  return localDate(clock(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

// The browser's own date, once the page is in the browser, and "" before: the
// server can't know the browser's date, so it marks no column Today.
function useBrowserToday(clock: Clock = systemNow): string {
  const isHydrated = useIsHydrated();
  if (!isHydrated) {
    return "";
  }
  return browserToday(clock);
}

export { useBrowserToday };
