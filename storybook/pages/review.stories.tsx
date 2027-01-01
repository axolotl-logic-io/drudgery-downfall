import preview from "#.storybook/preview.tsx";
import { GOAL_ENTRIES } from "#storybook/shared/goals.ts";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalReviewPage } from "@/web/features/goals/goal-review-page.tsx";

const meta = preview.meta({
  component: GoalReviewPage,
  decorators: [topSitePage({ label: t("review.title") })],
  parameters: { layout: "fullscreen" },
  args: {
    goals: GOAL_ENTRIES.map(
      ({ goal: { id, name, motivation = "" }, openTasks, habitCount }, index) => ({
        id,
        name,
        motivation,
        tasks: openTasks,
        habits: habitCount,
        tallies: 0,
        essays: index % 2,
        lists: 0,
      }),
    ),
  },
});

export const Default = meta.story({});
