import preview from "#.storybook/preview.tsx";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { signedOutPage, sitePage } from "#storybook/shared/site-page.tsx";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  SKIRMISH_VIEW,
  WINNER,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { t } from "#tests/shared/site-text.ts";
import { SkirmishEnd } from "@/web/features/skirmishes/skirmish-end.tsx";

const FIGHT = { label: t("fights.heading") };

const meta = preview.meta({
  component: SkirmishEnd,
  parameters: { layout: "fullscreen" },
  args: { view: WON_VIEW, viewer: WINNER },
});

export const Won = meta.story({ decorators: [sitePage(HOME, FIGHT)] });

export const Defeated = meta.story({
  decorators: [sitePage(HOME, FIGHT)],
  args: { view: { ...CORRESPONDENCE_VIEW, outcome: "defeated" }, viewer: GUEST },
});

export const Idle = meta.story({
  decorators: [sitePage(HOME, FIGHT)],
  args: { view: { ...SKIRMISH_VIEW, outcome: "idle" }, viewer: GUEST },
});

export const Fled = meta.story({
  decorators: [sitePage(HOME, FIGHT)],
  args: { view: { ...SKIRMISH_VIEW, outcome: "fled" }, viewer: GUEST },
});

export const SignedOut = meta.story({
  decorators: [signedOutPage(FIGHT)],
  args: { viewer: undefined },
});
