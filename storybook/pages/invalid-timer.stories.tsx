import preview from "#.storybook/preview.tsx";
import { barePage, signedOutPage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { InvalidTimerPage } from "@/web/features/timer/invalid-timer-page.tsx";

const meta = preview.meta({
  component: InvalidTimerPage,
  parameters: { layout: "fullscreen" },
  args: { focus: false },
});

export const Default = meta.story({
  decorators: [signedOutPage({ label: t("timer.heading") })],
});

export const Focused = meta.story({ decorators: [barePage], args: { focus: true } });
