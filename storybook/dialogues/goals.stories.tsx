import preview from "#.storybook/preview.tsx";
import { BROWSING } from "#storybook/shared/goals.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { THESIS } from "#storybook/shared/passages.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

const meta = preview.meta({
  component: GoalsPage,
  decorators: [sitePage({ label: t("goalsPage.name") })],
  parameters: { layout: "fullscreen" },
  args: {
    query: "",
    browsing: { ...BROWSING, pins: BROWSING.pins.filter(({ id }) => id === THESIS.id) },
    found: undefined,
    pending: [],
  },
});

export const AddTask = meta.story({
  play: opensDialog(
    t("taskWords.addTask"),
    click("button", t("goalsPage.addTo", { name: t("passages.kinds.task") })),
  ),
});

export const AddRepeatableTask = meta.story({
  play: opensDialog(
    t("habitWords.addTask"),
    click("button", t("goalsPage.addTo", { name: t("passages.kinds.habit") })),
  ),
});
