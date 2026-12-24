import { fn } from "storybook/test";
import { HomeTaskAdd } from "@/components/features/passages/home-task-add.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { STREAK_PASSAGES } from "../../../shared/passages.ts";

// Home's add button, which adds a recurring task.
const meta = preview.meta({
  component: HomeTaskAdd,
  args: {
    passages: STREAK_PASSAGES,
    action: { run: fn(() => Promise.resolve(true)), busy: false },
  },
});

export const Ready = meta.story({});

export const Busy = meta.story({
  args: { action: { run: fn(() => Promise.resolve(true)), busy: true } },
});
