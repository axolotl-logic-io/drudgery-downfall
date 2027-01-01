import preview from "#.storybook/preview.tsx";
import {
  HABITS,
  LABELLED_TASK,
  MOVE_GOALS,
  RECURRING_TASK,
  TALLIES,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { SEVEN_DAY_TALLY, TALLY_TODAY } from "#storybook/shared/tallies.ts";
import { ItemPage } from "@/web/features/passages/item-page.tsx";

const meta = preview.meta({
  component: ItemPage,
  args: {
    goalId: THESIS_ID,
    passage: TASKS,
    item: LABELLED_TASK,
    history: { since: "2026-11-02", checkOffs: [], totals: [] },
    today: TALLY_TODAY,
    moveGoals: MOVE_GOALS,
  },
});

export const OpenTask = meta.story({});

export const Habit = meta.story({
  args: {
    passage: HABITS,
    item: {
      ...RECURRING_TASK,
      days: [1, 3, 5, 6],
      aimTimes: 3,
      cadence: "weekly",
      timesToday: 1,
      timesInPeriod: 4,
      checkedOff: true,
    },
    history: {
      since: "2026-11-02",
      checkOffs: [
        { date: "2026-12-02", times: 1 },
        { date: "2026-12-04", times: 3 },
        { date: "2026-12-17", times: 1 },
        { date: "2026-12-18", times: 2 },
        { date: TALLY_TODAY, times: 1 },
      ],
      totals: [],
    },
  },
});

export const Tally = meta.story({
  args: {
    passage: TALLIES,
    item: { ...LABELLED_TASK, id: SEVEN_DAY_TALLY.id, text: SEVEN_DAY_TALLY.text },
    history: { since: "2026-11-02", checkOffs: [], totals: SEVEN_DAY_TALLY.days },
    tallies: { tallies: [SEVEN_DAY_TALLY], today: TALLY_TODAY },
  },
});
