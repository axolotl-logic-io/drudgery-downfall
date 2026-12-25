import {
  SCHEDULE,
  type TimerDurations,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/hooks/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

const PANEL_SCHEDULE = "timer:panel";
const preferences = createBrowserPreferences(
  (stored) => SCHEDULE.safeParse(parsePreferenceJson(stored)).data,
  "sessionStorage",
);

function usePanelSchedule(): TimerSchedule | undefined {
  const timer = useAccountTimer();
  const guestSchedule = useBrowserPreference(preferences, PANEL_SCHEDULE);
  if (timer !== undefined) {
    return timer.schedule;
  }
  return guestSchedule;
}

function startBrowserTimer(durations: TimerDurations): void {
  preferences.write(
    PANEL_SCHEDULE,
    JSON.stringify({ ...durations, startMs: systemNowMs() }),
  );
}

function stopBrowserTimer(): void {
  preferences.write(PANEL_SCHEDULE, "null");
}

export { startBrowserTimer, stopBrowserTimer, usePanelSchedule };
