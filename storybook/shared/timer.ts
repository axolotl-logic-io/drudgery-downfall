import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";

const TIMER_ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000931");

const NOW = Date.parse("2026-12-19T14:10:00Z");

const WORKING: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-12-19T14:00:00Z"),
};
const ON_BREAK: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-12-19T13:43:00Z"),
};

function stopClock(): () => void {
  const { now } = Date;
  Date.now = (): number => NOW;
  return (): void => {
    Date.now = now;
  };
}

export { NOW, ON_BREAK, stopClock, TIMER_ACCOUNT, WORKING };
