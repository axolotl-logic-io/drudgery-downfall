import preview from "#.storybook/preview.tsx";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/components/features/timer/timer-display.tsx";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";

const WORK_ELAPSED_MINUTES = 10;
const BREAK_ELAPSED_MINUTES = 27;
const LONG_WORK_ELAPSED_MINUTES = 12;

// The schedules start relative to when the stories load, so their timers run.
const LOADED_MS = Date.now();

const WORK_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: LOADED_MS - WORK_ELAPSED_MINUTES * MS_PER_MINUTE,
};

const BREAK_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: LOADED_MS - BREAK_ELAPSED_MINUTES * MS_PER_MINUTE,
};

const LONG_WORK_SCHEDULE: TimerSchedule = {
  workMinutes: 90,
  breakMinutes: 15,
  startMs: LOADED_MS - LONG_WORK_ELAPSED_MINUTES * MS_PER_MINUTE,
};

// The timer's countdown display for a schedule.
const meta = preview.meta({
  component: TimerDisplay,
  parameters: {
    layout: "centered",
  },
});

export const WorkPhase = meta.story({
  args: {
    schedule: WORK_SCHEDULE,
  },
});

export const BreakPhase = meta.story({
  args: {
    schedule: BREAK_SCHEDULE,
  },
});

export const OverOneHour = meta.story({
  args: {
    schedule: LONG_WORK_SCHEDULE,
  },
});

export const InvalidSchedule = meta.story({
  render: () => <InvalidTimer />,
});
