import preview from "#.storybook/preview.tsx";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { NewGoalPage } from "@/web/features/goals/new-goal-page.tsx";

const meta = preview.meta({
  component: NewGoalPage,
  decorators: [
    sitePage({ label: t("goalsPage.name"), href: GOALS_PATH }, { label: t("newGoal.title") }),
  ],
  parameters: { layout: "fullscreen" },
  args: { active: 2 },
});

export const Default = meta.story({});

export const TooManyGoals = meta.story({ args: { active: ACTIVE_GOALS_MAX } });
