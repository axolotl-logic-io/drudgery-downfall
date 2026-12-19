import { TimerHourglass } from "@/shared/presentation/timer/timer-hourglass.tsx";
import preview from "../../../../.storybook/preview.tsx";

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
