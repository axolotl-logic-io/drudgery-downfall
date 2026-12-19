import { fn } from "storybook/test";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";

const MINUTE_MS = 60_000;
const ELAPSED_MINUTES = 8;

// Another account's timer, as a shared timer shows it.
const SHARED_TIMER_ACCOUNT = USER_ID.parse(
  "00000000-0000-4000-8000-000000000931",
);
// The schedule starts relative to when the story loads, so the timer runs.
const SHARED_TIMER_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.now() - ELAPSED_MINUTES * MINUTE_MS,
};

const TRAIL_ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000921");
const TRAIL_OTHER_ACCOUNT = USER_ID.parse(
  "00000000-0000-4000-8000-000000000922",
);
const TRAIL_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-04-12T14:00:00Z"),
};

// A timer start that resolves to the schedule it was given.
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

export {
  SHARED_TIMER_ACCOUNT,
  SHARED_TIMER_SCHEDULE,
  startTimer,
  TRAIL_ACCOUNT,
  TRAIL_OTHER_ACCOUNT,
  TRAIL_SCHEDULE,
};
