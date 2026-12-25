import type { LocalDate } from "@/domain/shared/local-date.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { systemNow } from "@/util/shared/clock.ts";
import { localDate } from "@/util/shared/local-date.ts";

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
