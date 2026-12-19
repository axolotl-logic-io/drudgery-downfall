import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The timer page's frame: a reading column, or a full viewport while running.
const meta = preview.meta({
  title: "Presentation/Timer/Timer Layout",
  component: TimerLayout,
  tags: ["autodocs"],
  args: { children: <p>25:00</p> },
});

export const Setup = meta.story({});

export const Running = meta.story({
  args: { running: true },
});

export const Focus = meta.story({
  args: { running: true, focus: true },
});
