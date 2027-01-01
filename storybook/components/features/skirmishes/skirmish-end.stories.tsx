import preview from "#.storybook/preview.tsx";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  SKIRMISH_VIEW,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { SkirmishEnd } from "@/web/features/skirmishes/skirmish-end.tsx";

const HEALTH = 15;

const meta = preview.meta({
  component: SkirmishEnd,
  args: { view: WON_VIEW, own: { viewer: GUEST, health: HEALTH } },
});

export const Won = meta.story({});

export const Idle = meta.story({ args: { view: { ...SKIRMISH_VIEW, outcome: "idle" } } });

export const Defeated = meta.story({
  args: { view: { ...CORRESPONDENCE_VIEW, outcome: "defeated" } },
});

export const HostFled = meta.story({
  args: { view: { ...SKIRMISH_VIEW, outcome: "fled" } },
});

export const Fled = meta.story({
  args: {
    view: SKIRMISH_VIEW,
    own: { viewer: { ...GUEST, standing: "fled" }, health: HEALTH },
  },
});

export const Removed = meta.story({
  args: {
    view: SKIRMISH_VIEW,
    own: { viewer: { ...GUEST, standing: "removed" }, health: HEALTH },
  },
});

export const SignedOut = meta.story({ args: { own: undefined } });
