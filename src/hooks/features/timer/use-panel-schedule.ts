import {
  SCHEDULE,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/hooks/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";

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

function startBrowserTimer(schedule: TimerSchedule): void {
  preferences.write(PANEL_SCHEDULE, JSON.stringify(schedule));
}

function stopBrowserTimer(): void {
  preferences.write(PANEL_SCHEDULE, "null");
}

export { startBrowserTimer, stopBrowserTimer, usePanelSchedule };
