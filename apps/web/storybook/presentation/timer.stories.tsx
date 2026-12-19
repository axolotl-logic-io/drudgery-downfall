import { TimerDial } from "@/shared/presentation/timer/timer-dial.tsx";
import { TimerHourglass } from "@/shared/presentation/timer/timer-hourglass.tsx";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Timer/Timer Faces",
  component: TimerHourglass,
  tags: ["autodocs"],
  args: { elapsedFraction: 0.4 },
});

export const Hourglass = meta.story({});

export const HourglassFull = meta.story({
  args: { elapsedFraction: 0 },
});

export const HourglassEmpty = meta.story({
  args: { elapsedFraction: 1 },
});

export const Dial = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-80" viewBox="0 0 420 420">
      <TimerDial elapsedFraction={0.4} />
    </svg>
  ),
});

export const Layout = meta.story({
  render: () => (
    <TimerLayout running={true}>
      <p>25:00</p>
    </TimerLayout>
  ),
});
