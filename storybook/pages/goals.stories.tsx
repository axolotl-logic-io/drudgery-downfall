import preview from "#.storybook/preview.tsx";
import { GOALS, NEXT_SUGGESTIONS, SUGGESTIONS } from "#storybook/shared/goal-cards.ts";
import { INVITATIONS } from "#storybook/shared/goals.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

const meta = preview.meta({
  component: GoalsPage,
  decorators: [sitePage(HOME, { label: t("goalsPage.name") })],
  parameters: { layout: "fullscreen" },
  args: { goals: GOALS, suggestions: SUGGESTIONS, pending: [] },
});

/** Two of the goals, one postponed and one retired, are hidden until someone shows them. */
export const Default = meta.story({});

/** The same goals with the suggestions of the day after. */
export const AnotherDay = meta.story({ args: { suggestions: NEXT_SUGGESTIONS } });

export const TwoGoals = meta.story({
  args: { goals: GOALS.filter(({ name }) => ["Life", "Thesis"].includes(name)) },
});

export const OnlyHiddenGoals = meta.story({
  args: {
    goals: GOALS.filter(({ status }) => status === "postponed" || status === "deleted"),
    suggestions: [],
  },
});

export const Invited = meta.story({ args: { pending: INVITATIONS } });

export const WithoutGoals = meta.story({ args: { goals: [], suggestions: [] } });
