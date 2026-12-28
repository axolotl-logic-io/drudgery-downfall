import type { LocalDate } from "@/domain/shared/local-date.ts";
import { systemNow } from "@/shared/clock.ts";
import { localDate } from "@/shared/local-date.ts";
import { useIsHydrated } from "@/web/shared/use-hydrated.ts";

function browserToday(): LocalDate {
  return localDate(
    systemNow(),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
}

function useBrowserToday(): LocalDate | undefined {
  return useIsHydrated() ? browserToday() : undefined;
}

export { useBrowserToday };
