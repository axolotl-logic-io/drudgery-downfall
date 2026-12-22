import { fn } from "storybook/test";
import { HomeTaskAdd } from "@/components/features/passages/home-task-add.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { STREAK_PASSAGES } from "../../../fixtures/passages.ts";

// Home's add button, which adds a task to a streak table.
const meta = preview.meta({
  component: HomeTaskAdd,
  tags: ["autodocs"],
  args: {
    passages: STREAK_PASSAGES,
    cadence: "daily",
    action: { run: fn(() => Promise.resolve(true)), busy: false },
  },
});

export const DailyTask = meta.story({});

export const WeeklyTask = meta.story({ args: { cadence: "weekly" } });

export const Busy = meta.story({
  args: { action: { run: fn(() => Promise.resolve(true)), busy: true } },
});
