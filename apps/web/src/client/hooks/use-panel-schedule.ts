import { useAccountTimer } from "@/client/hooks/use-account-timer.ts";
import { useBrowserPreference } from "@/client/hooks/use-browser-preference.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/shared/browser/browser-preferences.ts";
import {
  SCHEDULE,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";

const PANEL_SCHEDULE = "timer:panel";
const preferences = createBrowserPreferences(
  (stored) => SCHEDULE.safeParse(parsePreferenceJson(stored)).data,
  "failed-write",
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

export { startBrowserTimer, usePanelSchedule };
