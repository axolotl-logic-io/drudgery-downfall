import preview from "#.storybook/preview.tsx";
import { ON_BREAK, stopClock, WORKING } from "#storybook/shared/timer.ts";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/components/features/timer/timer-display.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";

const LONG_WORK: TimerSchedule = {
  workMinutes: 90,
  breakMinutes: 15,
  startMs: Date.parse("2026-04-12T13:58:00Z"),
};

// The timer's countdown display for a schedule.
const meta = preview.meta({
  component: TimerDisplay,
  beforeEach: stopClock,
  parameters: {
    layout: "centered",
  },
});

export const WorkPhase = meta.story({
  args: {
    schedule: WORKING,
  },
});

export const BreakPhase = meta.story({
  args: {
    schedule: ON_BREAK,
  },
});

export const OverOneHour = meta.story({
  args: {
    schedule: LONG_WORK,
  },
});

export const InvalidSchedule = meta.story({
  render: () => <InvalidTimer />,
});
