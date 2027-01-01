import preview from "#.storybook/preview.tsx";
import { barePage, signedOutPage } from "#storybook/shared/site-page.tsx";
import { stopClock, TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { t } from "#tests/shared/site-text.ts";
import { SharedTimer } from "@/web/features/timer/shared-timer.tsx";

const TIMER = { label: t("timer.titleOf", { name: "Stan" }) };

const meta = preview.meta({
  component: SharedTimer,
  beforeEach: stopClock,
  parameters: { layout: "fullscreen" },
  args: {
    account: TIMER_ACCOUNT,
    initial: { revision: 1, schedule: WORKING },
  },
});

export const Running = meta.story({ decorators: [signedOutPage(TIMER)] });

export const Waiting = meta.story({
  decorators: [signedOutPage(TIMER)],
  args: { initial: { revision: 0, schedule: null } },
});

export const WithoutName = meta.story({
  decorators: [signedOutPage({ label: t("timer.sharedTitle") })],
});

export const Focused = meta.story({ decorators: [barePage], args: { focus: true } });
