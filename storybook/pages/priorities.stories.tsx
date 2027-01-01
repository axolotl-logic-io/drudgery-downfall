import preview from "#.storybook/preview.tsx";
import { PRIORITY_PAIR, RANKED_TASKS } from "#storybook/shared/ranking.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { Priorities } from "@/web/features/priorities/priorities.tsx";

const meta = preview.meta({
  component: Priorities,
  decorators: [sitePage({ label: t("priorities.heading") })],
  parameters: { layout: "fullscreen" },
  args: { pair: PRIORITY_PAIR, ranking: RANKED_TASKS },
});

export const Default = meta.story({});

export const WithoutTasks = meta.story({ args: { pair: null, ranking: [] } });
