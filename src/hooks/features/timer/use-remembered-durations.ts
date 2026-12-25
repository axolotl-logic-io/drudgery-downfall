// The durations of the timer this browser tab last showed, kept in the
// tab's session storage, so the Timer panel offers them again in the same
// tab and nowhere else. The server never sees them. Without storage, as
// when the browser blocks it, they last until the page reloads. Only the
// browser imports this module.

import { DEFAULT_DURATIONS } from "@/constants/features/timer/timer.ts";
import {
  DURATIONS,
  type TimerDurations,
} from "@/domain/features/timer/schedule.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/hooks/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";

const KEY = "timer:durations";

const preferences = createBrowserPreferences(
  (stored) =>
    DURATIONS.safeParse(parsePreferenceJson(stored)).data ?? DEFAULT_DURATIONS,
  "sessionStorage",
);

function useRememberedDurations(): TimerDurations {
  return useBrowserPreference(preferences, KEY);
}

// Keeps durations as the tab's last.
function rememberDurations({
  workMinutes,
  breakMinutes,
}: TimerDurations): void {
  preferences.write(KEY, JSON.stringify({ workMinutes, breakMinutes }));
}

export { rememberDurations, useRememberedDurations };
