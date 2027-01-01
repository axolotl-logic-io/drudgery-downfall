import { HABIT, THESIS, TODAY } from "#storybook/shared/passages.ts";
import type { HabitGoal, HabitRecord } from "@/domain/features/streaks/habit-goal.ts";

const SINCE = "2026-11-02";

const HABIT_RECORD: HabitRecord = {
  habit: HABIT,
  since: SINCE,
  days: [
    { date: "2026-12-02", times: 1 },
    { date: "2026-12-04", times: 2 },
    { date: "2026-12-07", times: 1 },
    { date: "2026-12-09", times: 1 },
    { date: "2026-12-11", times: 1 },
    { date: "2026-12-16", times: 1 },
    { date: "2026-12-18", times: 1 },
  ],
  earlier: { before: SINCE, length: 0 },
};

const THESIS_HABITS: HabitGoal = {
  goal: { id: THESIS.id, name: THESIS.name },
  today: TODAY,
  habits: [HABIT_RECORD],
};

export { HABIT_RECORD, THESIS_HABITS };
