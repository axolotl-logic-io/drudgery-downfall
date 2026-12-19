import { fn } from "storybook/test";
import { TimerFace } from "@/client/features/timer/timer-display.tsx";
import { TimerDurationFields } from "@/client/features/timer/timer-duration-fields.tsx";
import preview from "../../../.storybook/preview.tsx";

const MINUTE_MS = 60_000;
const START_MS = Date.parse("2026-04-12T14:00:00Z");
const WORK_LEFT_MINUTES = 15;
const BREAK_LEFT_MINUTES = 3;
const WORK_DONE = 0.4;
const BREAK_DONE = 0.4;
const SPRINT_WORDS = 320;
const NEXT_MINUTES = 5;

function minuteChoices(
  minutes: readonly string[],
): readonly { readonly value: string; readonly label: string }[] {
  return minutes.map((each) => ({ value: each, label: `${each} minutes` }));
}

const MINUTES = minuteChoices(["15", "25", "45", "50"]);
const BREAKS = minuteChoices(["5", "10", "15"]);

// The timer's dial for one phase: the time left, how far the phase has run,
// and the words written in the sprint so far.
const meta = preview.meta({
  title: "Features/Timer/Timer Face",
  component: TimerFace,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
  args: {
    words: undefined,
    phase: {
      kind: "work",
      startMs: START_MS,
      remainingMs: WORK_LEFT_MINUTES * MINUTE_MS,
      elapsedFraction: WORK_DONE,
    },
  },
});

export const Work = meta.story({});

export const WorkWithWords = meta.story({
  args: { words: SPRINT_WORDS, upcoming: NEXT_MINUTES },
});

export const Break = meta.story({
  args: {
    phase: {
      kind: "break",
      startMs: START_MS,
      remainingMs: BREAK_LEFT_MINUTES * MINUTE_MS,
      elapsedFraction: BREAK_DONE,
    },
  },
});

export const DurationFields = meta.story({
  render: () => (
    <div className="grid w-72 gap-3">
      <TimerDurationFields
        rest={{
          label: "Break",
          options: BREAKS,
          value: "5",
          onValueChange: fn(),
        }}
        work={{
          label: "Work",
          options: MINUTES,
          value: "25",
          onValueChange: fn(),
        }}
      />
    </div>
  ),
});
