import preview from "#.storybook/preview.tsx";
import { GUEST, SKIRMISH_VIEW, WON_VIEW } from "#storybook/shared/skirmishes.ts";
import { FightChoices } from "@/web/features/fights/fight-choices.tsx";

const HEALTH = 15;

const meta = preview.meta({
  component: FightChoices,
  args: { lastFight: undefined, needsHealing: false },
});

export const FirstFight = meta.story({});

export const AfterWinning = meta.story({
  args: { lastFight: { view: WON_VIEW, own: { viewer: GUEST, health: HEALTH } } },
});

export const AfterFleeing = meta.story({
  args: {
    lastFight: {
      view: SKIRMISH_VIEW,
      own: { viewer: { ...GUEST, standing: "fled" }, health: HEALTH },
    },
  },
});

export const WithoutHealth = meta.story({ args: { needsHealing: true } });
