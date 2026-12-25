import preview from "#.storybook/preview.tsx";
import { TimerFace } from "@/components/features/timer/timer-display.tsx";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";

const START_MS = Date.parse("2026-04-12T14:00:00Z");
const WORK_LEFT_MINUTES = 15;
const BREAK_LEFT_MINUTES = 3;
const PHASE_DONE = 0.4;
const SPRINT_WORDS = 320;

// The timer's face on its own.
const meta = preview.meta({
  component: TimerFace,
  parameters: {
    layout: "centered",
  },
  args: {
    schedule: { workMinutes: 25, breakMinutes: 5 },
    phase: {
      kind: "work",
      startMs: START_MS,
      remainingMs: WORK_LEFT_MINUTES * MS_PER_MINUTE,
      elapsedFraction: PHASE_DONE,
    },
    words: undefined,
  },
});

export const Work = meta.story({});

export const WorkWithWords = meta.story({ args: { words: SPRINT_WORDS } });

export const Break = meta.story({
  args: {
    phase: {
      kind: "break",
      startMs: START_MS,
      remainingMs: BREAK_LEFT_MINUTES * MS_PER_MINUTE,
      elapsedFraction: PHASE_DONE,
    },
  },
});
