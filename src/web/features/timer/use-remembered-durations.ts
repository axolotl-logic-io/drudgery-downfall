import {
  DURATIONS,
  type TimerDurations,
} from "@/domain/features/timer/schedule.ts";
import { DEFAULT_DURATIONS } from "@/shared/constants/timer.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/web/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/web/shared/use-browser-preference.ts";

const KEY = "timer:durations";

const preferences = createBrowserPreferences(
  (stored) =>
    DURATIONS.safeParse(parsePreferenceJson(stored)).data ?? DEFAULT_DURATIONS,
  "sessionStorage",
);

function useRememberedDurations(): TimerDurations {
  return useBrowserPreference(preferences, KEY);
}

function rememberDurations({
  workMinutes,
  breakMinutes,
}: TimerDurations): void {
  preferences.write(KEY, JSON.stringify({ workMinutes, breakMinutes }));
}

export { rememberDurations, useRememberedDurations };
