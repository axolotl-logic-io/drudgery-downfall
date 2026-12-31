import preview from "#.storybook/preview.tsx";
import { pageFrame } from "#storybook/shared/page-frame.tsx";
import { MINOTAUR, SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

const meta = preview.meta({
  component: StartSkirmish,
  decorators: [pageFrame],
  parameters: { layout: "fullscreen" },
  args: { monster: MINOTAUR, view: { skirmish: undefined, needsHealing: false } },
});

export const Ready = meta.story({});

export const AlreadyFighting = meta.story({
  args: { view: { skirmish: SKIRMISH_IN_PROGRESS, needsHealing: false } },
});

export const WithoutHealth = meta.story({
  args: { view: { skirmish: undefined, needsHealing: true } },
});
