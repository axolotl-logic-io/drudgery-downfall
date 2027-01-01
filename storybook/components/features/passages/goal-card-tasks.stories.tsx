import preview from "#.storybook/preview.tsx";
import { SECTION_TWO, TASK_PASSAGE_TASKS, TASKS, THESIS_ID } from "#storybook/shared/passages.ts";
import { GoalCardTasks } from "@/web/features/passages/goal-card-tasks.tsx";

const meta = preview.meta({
  component: GoalCardTasks,
  args: {
    goalId: THESIS_ID,
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    labels: [SECTION_TWO],
    label: "Tasks in Thesis",
    heading: true,
  },
});

export const OnGoalsPage = meta.story({});

export const WithoutHeading = meta.story({ args: { heading: false } });
