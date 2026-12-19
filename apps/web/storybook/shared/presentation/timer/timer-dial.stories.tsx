import { TimerDial } from "@/shared/presentation/timer/timer-dial.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The timer's dial: its rings, seal, inscriptions, and markers.
const meta = preview.meta({
  title: "Presentation/Timer/Timer Dial",
  component: TimerDial,
  tags: ["autodocs"],
  args: { elapsedFraction: 0.4 },
});

export const Partial = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-80" viewBox="0 0 420 420">
      <TimerDial elapsedFraction={0.4} />
    </svg>
  ),
});

export const Start = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-80" viewBox="0 0 420 420">
      <TimerDial elapsedFraction={0} />
    </svg>
  ),
});

export const Finished = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-80" viewBox="0 0 420 420">
      <TimerDial elapsedFraction={1} />
    </svg>
  ),
});
