import { fn } from "storybook/test";
import {
  ComingDateAdd,
  HomeSpellAdd,
} from "@/client/features/passages/home-spell-add.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATES,
  PROPHECIES,
  STREAK_PASSAGES,
} from "../../../fixtures/passages.ts";

// Home's add buttons: one adds a task to a streak table, the other adds a
// coming date.
const meta = preview.meta({
  title: "Features/Passages/Home Spell Add",
  component: HomeSpellAdd,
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
  args: { destination: { passages: PROPHECIES, dates: COMING_DATES } },
});

export const Busy = meta.story({
  args: { action: { run: fn(() => Promise.resolve(true)), busy: true } },
});

export const FromHome = meta.story({
  render: () => <ComingDateAdd dates={COMING_DATES} passages={PROPHECIES} />,
});
