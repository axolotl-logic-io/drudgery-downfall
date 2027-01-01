import preview from "#.storybook/preview.tsx";
import { GoalCards } from "#storybook/mockups/goal-cards.tsx";
import { GOAL_CARD_ENTRIES, GOAL_CARD_ITEMS } from "#storybook/shared/goal-cards.ts";
import { TODAY } from "#storybook/shared/passages.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";

const meta = preview.meta({
  component: GoalCards,
  decorators: [sitePage({ label: t("goalsPage.name") })],
  parameters: { layout: "fullscreen" },
  args: { entries: GOAL_CARD_ENTRIES, items: GOAL_CARD_ITEMS, day: TODAY },
});

/** Each card keeps its suggestion all day. */
export const Default = meta.story({});

/** The same goals and items with the suggestions of another day. */
export const AnotherDay = meta.story({ args: { day: "2026-12-20" } });

export const TwoGoals = meta.story({
  args: {
    entries: GOAL_CARD_ENTRIES.filter(({ goal }) => ["Life", "Thesis"].includes(goal.name)),
  },
});
