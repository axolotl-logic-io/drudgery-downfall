import preview from "#.storybook/preview.tsx";
import { HOME, NEW_HOME } from "#storybook/shared/home.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { MonitorPage } from "@/web/features/streaks/monitor-page.tsx";

const meta = preview.meta({
  component: MonitorPage,
  decorators: [sitePage({ label: t("monitor.heading") })],
  parameters: { layout: "fullscreen" },
  args: { items: HOME },
});

export const Default = meta.story({});

/** Goals that nobody has added a subgoal or an essay to. */
export const WithoutItems = meta.story({
  args: { items: { ...HOME, tasks: [], parts: [], records: [] } },
});

export const WithoutGoals = meta.story({ args: { items: NEW_HOME } });
