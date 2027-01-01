import { HABIT_RECORD } from "#storybook/shared/habits.ts";
import {
  CHAPTER_TWO,
  DONE_TASK,
  SOURCES,
  TALLY,
  TASKS,
  THESIS,
  TODAY,
} from "#storybook/shared/passages.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";

const HISTORY: GoalHistory = {
  goalId: THESIS.id,
  today: TODAY,
  habits: [HABIT_RECORD],
  tallies: [
    {
      ...TALLY,
      sum: "4870",
      days: [
        { date: "2026-12-01", total: "350" },
        { date: "2026-12-04", total: "610" },
        { date: "2026-12-09", total: "460" },
        ...TALLY.days,
      ],
    },
  ],
  writing: [
    {
      passage: CHAPTER_TWO,
      days: [
        { date: "2026-12-04", total: "240" },
        { date: "2026-12-13", total: "310" },
        { date: "2026-12-15", total: "220" },
        { date: "2026-12-16", total: "-180" },
        { date: "2026-12-18", total: "150" },
      ],
    },
    { passage: SOURCES, days: [{ date: "2026-12-11", total: "2" }] },
  ],
  finished: [
    { id: DONE_TASK.id, passageId: TASKS.id, text: DONE_TASK.text, finishedOn: "2026-12-17" },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000841"),
      passageId: TASKS.id,
      text: "Print the figures",
      finishedOn: "2026-12-16",
    },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000842"),
      passageId: TASKS.id,
      text: "Email the librarian about the missing volume",
      finishedOn: "2026-12-08",
    },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000843"),
      passageId: TASKS.id,
      text: "Choose the three case studies",
      finishedOn: "2026-11-05",
    },
  ],
};

export { HISTORY };
