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
    zoteroOutcome: undefined,
  },
});

export const Default = meta.story({});

export const Invited = meta.story({ args: { pending: INVITATIONS } });

export const Searching = meta.story({
  args: { query: "argument", browsing: undefined, found: FOUND },
});

export const WithoutGoals = meta.story({
  args: { browsing: { entries: [], folios: [], pins: [] } },
});
