import { fn } from "storybook/test";
import {
  ComingDateAdd,
  HomeTaskAdd,
} from "@/client/features/passages/home-task-add.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATES,
  DATE_PASSAGES,
  STREAK_PASSAGES,
} from "../../../fixtures/passages.ts";

// Home's add buttons: one adds a task to a streak table, the other adds a
// coming date.
const meta = preview.meta({
  component: HomeTaskAdd,
  tags: ["autodocs"],
  args: {
    destination: { passages: STREAK_PASSAGES, cadence: "daily" },
    action: { run: fn(() => Promise.resolve(true)), busy: false },
  },
});

export const DailyTask = meta.story({});

export const WeeklyTask = meta.story({
  args: { destination: { passages: STREAK_PASSAGES, cadence: "weekly" } },
});

export const ComingDate = meta.story({
  args: { destination: { passages: DATE_PASSAGES, dates: COMING_DATES } },
});

export const Busy = meta.story({
  args: { action: { run: fn(() => Promise.resolve(true)), busy: true } },
});

export const FromHome = meta.story({
  render: () => <ComingDateAdd dates={COMING_DATES} passages={DATE_PASSAGES} />,
});
