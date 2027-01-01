import {
  HABITS,
  LIFE,
  LIFE_HABITS,
  LIFE_TASKS,
  TASKS,
  THESIS,
  TODAY,
} from "#storybook/shared/passages.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";

const QUICK_ADD_GOALS: readonly QuickAddGoal[] = [
  {
    ...THESIS,
    today: TODAY,
    passages: [
      { ...HABITS, type: "habit" },
      { ...TASKS, type: "task" },
    ],
  },
  {
    ...LIFE,
    today: TODAY,
    passages: [
      { ...LIFE_HABITS, type: "habit" },
      { ...LIFE_TASKS, type: "task" },
    ],
  },
];

export { QUICK_ADD_GOALS };
