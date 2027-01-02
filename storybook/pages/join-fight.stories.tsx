import preview from "#.storybook/preview.tsx";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { signedOutPage, sitePage } from "#storybook/shared/site-page.tsx";
import { CORRESPONDENCE_VIEW, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { t } from "#tests/shared/site-text.ts";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";

const FIGHT = { label: t("fights.heading") };

const meta = preview.meta({
  component: JoinSkirmish,
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: { initial: SKIRMISH_VIEW, entry: { kind: "signed-in", needsHealing: false } },
});

export const SignedIn = meta.story({ decorators: [sitePage(HOME, FIGHT)] });

export const Correspondence = meta.story({
  decorators: [sitePage(HOME, FIGHT)],
  args: { initial: CORRESPONDENCE_VIEW },
});

export const SignedOut = meta.story({
  decorators: [signedOutPage(FIGHT)],
  args: { entry: { kind: "signed-out", signIn: "/login" } },
});

export const WithoutHealth = meta.story({
  decorators: [sitePage(HOME, FIGHT)],
  args: { entry: { kind: "signed-in", needsHealing: true } },
});
