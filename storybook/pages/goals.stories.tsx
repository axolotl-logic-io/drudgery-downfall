import preview from "#.storybook/preview.tsx";
import { BROWSING, FOUND, INVITATIONS } from "#storybook/shared/goals.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

const meta = preview.meta({
  component: GoalsPage,
  decorators: [sitePage({ label: t("goalsPage.name") })],
  parameters: { layout: "fullscreen" },
  args: {
    query: "",
    browsing: BROWSING,
    found: undefined,
    pending: [],
  },
});

/** Two of the goals, one postponed and one retired, are hidden until someone shows them. */
export const Default = meta.story({});

export const OnlyHiddenGoals = meta.story({
  args: {
    browsing: {
      entries: BROWSING.entries.filter(({ goal }) =>
        ["postponed", "deleted"].includes(goal.status),
      ),
      folios: [],
      pins: [],
    },
  },
});

export const Invited = meta.story({ args: { pending: INVITATIONS } });

export const Searching = meta.story({
  args: { query: "argument", browsing: undefined, found: FOUND },
});

export const WithoutGoals = meta.story({
  args: { browsing: { entries: [], folios: [], pins: [] } },
});
