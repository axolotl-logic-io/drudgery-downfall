import preview from "#.storybook/preview.tsx";
import { t } from "#samples/site-text.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { GUEST, SKIRMISH_VIEW, WINNER, WON_VIEW } from "#storybook/shared/skirmishes.ts";
import { FightChoices } from "@/web/features/fights/fight-choices.tsx";

const meta = preview.meta({
  component: FightChoices,
  decorators: [sitePage(HOME, { label: t("fights.heading") })],
  parameters: { layout: "fullscreen" },
  args: { lastFight: undefined, needsHealing: false },
});

export const FirstFight = meta.story({});

export const AfterWinning = meta.story({
  args: { lastFight: { view: WON_VIEW, viewer: WINNER } },
});

export const AfterFleeing = meta.story({
  args: {
    lastFight: {
      view: SKIRMISH_VIEW,
      viewer: { ...GUEST, standing: "fled" },
    },
  },
});

export const WithoutHealth = meta.story({ args: { needsHealing: true } });
