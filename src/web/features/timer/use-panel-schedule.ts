import {
  SCHEDULE,
  type TimerDurations,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { useAccountTimer } from "@/web/features/timer/use-account-timer.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/web/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/web/shared/use-browser-preference.ts";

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
