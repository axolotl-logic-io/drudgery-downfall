import preview from "#.storybook/preview.tsx";
import { pageFrame } from "#storybook/shared/page-frame.tsx";
import { MINOTAUR } from "#storybook/shared/skirmishes.ts";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

const VIEW = { needsHealing: false, work: { recurring: 3, oneOff: 5, words: 420 } };

const meta = preview.meta({
  component: StartSkirmish,
  decorators: [pageFrame],
  parameters: { layout: "fullscreen" },
  args: { mode: "live", monster: MINOTAUR, view: VIEW },
});

export const Live = meta.story({});

export const Correspondence = meta.story({ args: { mode: "correspondence" } });

export const WithoutWork = meta.story({
  args: { view: { ...VIEW, work: { recurring: 0, oneOff: 0, words: 0 } } },
});

export const WithoutHealth = meta.story({
  args: { view: { ...VIEW, needsHealing: true } },
});
