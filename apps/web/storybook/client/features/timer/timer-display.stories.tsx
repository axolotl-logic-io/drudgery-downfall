import {
  InvalidTimer,
  TimerDisplay,
  TimerFace,
} from "@/client/features/timer/timer-display.tsx";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../../.storybook/preview.tsx";

const MINUTE_MS = 60_000;
const WORK_ELAPSED_MINUTES = 10;
const BREAK_ELAPSED_MINUTES = 27;
const LONG_WORK_ELAPSED_MINUTES = 12;
const FIXED_NOW_MS = Date.parse("2026-04-12T14:30:00Z");
const START_MS = Date.parse("2026-04-12T14:00:00Z");
const WORK_LEFT_MINUTES = 15;
const BREAK_LEFT_MINUTES = 3;
const WORK_DONE = 0.4;
const BREAK_DONE = 0.4;
const SPRINT_WORDS = 320;
const NEXT_MINUTES = 5;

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

// The timer's countdown display for a schedule, plus its dial on its own.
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

export const FaceWork = meta.story({
  render: () => (
    <TimerFace
      phase={{
        kind: "work",
        startMs: START_MS,
        remainingMs: WORK_LEFT_MINUTES * MINUTE_MS,
        elapsedFraction: WORK_DONE,
      }}
      words={undefined}
    />
  ),
});

export const FaceWorkWithWords = meta.story({
  render: () => (
    <TimerFace
      phase={{
        kind: "work",
        startMs: START_MS,
        remainingMs: WORK_LEFT_MINUTES * MINUTE_MS,
        elapsedFraction: WORK_DONE,
      }}
      upcoming={NEXT_MINUTES}
      words={SPRINT_WORDS}
    />
  ),
});

export const FaceBreak = meta.story({
  render: () => (
    <TimerFace
      phase={{
        kind: "break",
        startMs: START_MS,
        remainingMs: BREAK_LEFT_MINUTES * MINUTE_MS,
        elapsedFraction: BREAK_DONE,
      }}
      words={undefined}
    />
  ),
});
