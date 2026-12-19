import {
  InvalidTimer,
  TimerDisplay,
} from "@/client/features/timer/timer-display.tsx";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../../.storybook/preview.tsx";

const MINUTE_MS = 60_000;
const WORK_ELAPSED_MINUTES = 10;
const BREAK_ELAPSED_MINUTES = 27;
const LONG_WORK_ELAPSED_MINUTES = 12;
const FIXED_NOW_MS = Date.parse("2026-04-12T14:30:00Z");

function fixedClock(): number {
  return FIXED_NOW_MS;
}

const WORK_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: FIXED_NOW_MS - WORK_ELAPSED_MINUTES * MINUTE_MS,
};

const BREAK_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: FIXED_NOW_MS - BREAK_ELAPSED_MINUTES * MINUTE_MS,
};

const LONG_WORK_SCHEDULE: TimerSchedule = {
  workMinutes: 90,
  breakMinutes: 15,
  startMs: FIXED_NOW_MS - LONG_WORK_ELAPSED_MINUTES * MINUTE_MS,
};

const meta = preview.meta({
  title: "Features/Timer/Timer Display",
  component: TimerDisplay,
  parameters: {
    layout: "centered",
  },
  args: {
    clock: fixedClock,
  },
});

export const WorkPhase = meta.story({
  args: {
    schedule: WORK_SCHEDULE,
    showNextDuration: true,
  },
});

export const BreakPhase = meta.story({
  args: {
    schedule: BREAK_SCHEDULE,
    showNextDuration: true,
  },
});

export const OverOneHour = meta.story({
  args: {
    schedule: LONG_WORK_SCHEDULE,
    showNextDuration: true,
  },
});

export const InvalidSchedule = meta.story({
  render: () => <InvalidTimer />,
});
