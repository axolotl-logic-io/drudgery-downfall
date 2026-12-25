import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";

const TIMER_ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000931");

// 10 minutes into the work period of WORKING, and 2 into the break of
// ON_BREAK.
const NOW = Date.parse("2026-04-12T14:10:00Z");

const WORKING: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-04-12T14:00:00Z"),
};
const ON_BREAK: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-04-12T13:43:00Z"),
};

// Holds the browser's clock at NOW while a story shows, as its beforeEach.
// Storybook's spyOn would never return: it logs each call as an action, and
// the action's ID reads Date.now again.
function stopClock(): () => void {
  const { now } = Date;
  Date.now = (): number => NOW;
  return (): void => {
    Date.now = now;
  };
}

export { ON_BREAK, stopClock, TIMER_ACCOUNT, WORKING };
