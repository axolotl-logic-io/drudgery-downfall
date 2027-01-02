import preview from "#.storybook/preview.tsx";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { signedOutPage, sitePage } from "#storybook/shared/site-page.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { t } from "#tests/shared/site-text.ts";
import { OwnTimer } from "@/web/features/timer/own-timer.tsx";

const TIMER = { label: t("timer.ownTitle"), isWide: true };

const meta = preview.meta({
  component: OwnTimer,
  beforeEach: stopClock,
  parameters: { layout: "fullscreen" },
});

export const Running = meta.story({ decorators: [sitePage(HOME, TIMER), withTimer(WORKING)] });

export const Idle = meta.story({ decorators: [sitePage(HOME, TIMER), withTimer()] });

export const SignedOut = meta.story({ decorators: [signedOutPage(TIMER)] });
