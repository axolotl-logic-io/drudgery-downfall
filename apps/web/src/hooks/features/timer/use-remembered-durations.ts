// The durations of the timer this browser tab last showed, kept in the
// tab's session storage, so the Timer panel offers them again in the same
// tab and nowhere else. The server never sees them. Without storage, as
// when the browser blocks it, nothing is kept and the panel offers the
// defaults. Only the browser imports this module.

import { DEFAULT_DURATIONS } from "@/constants/features/timer/timer.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/shared/browser/browser-preferences.ts";
import { parseTimerDurations } from "@/shared/text/timer/schedule.ts";

const KEY = "timer:durations";

const preferences = createBrowserPreferences(
  (stored) =>
    parseTimerDurations(parsePreferenceJson(stored)) ?? DEFAULT_DURATIONS,
  "silent",
  "sessionStorage",
);

function useRememberedDurations(): TimerDurations {
  return useBrowserPreference(preferences, KEY);
}

// Keeps durations as the tab's last. A browser that refuses keeps nothing.
function rememberDurations({
  workMinutes,
  breakMinutes,
}: TimerDurations): void {
  preferences.write(KEY, JSON.stringify({ workMinutes, breakMinutes }));
}

export { rememberDurations, useRememberedDurations };
