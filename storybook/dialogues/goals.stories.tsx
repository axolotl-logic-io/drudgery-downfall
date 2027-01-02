import preview from "#.storybook/preview.tsx";
import { GOALS, SUGGESTIONS } from "#storybook/shared/goal-cards.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

const meta = preview.meta({
  component: GoalsPage,
  decorators: [sitePage(HOME, { label: t("goalsPage.name") })],
  parameters: { layout: "fullscreen" },
  args: { goals: GOALS.slice(0, 2), suggestions: SUGGESTIONS, pending: [] },
  play: opensDialog(t("newGoal.title"), click("button", t("newGoal.open"))),
});

export const NewGoal = meta.story({});

/** Someone with as many active goals as they can have learns how to make room. */
export const TooManyGoals = meta.story({
  args: {
    goals: GOALS.slice(0, ACTIVE_GOALS_MAX).map((goal) => ({ ...goal, status: "active" })),
  },
});
