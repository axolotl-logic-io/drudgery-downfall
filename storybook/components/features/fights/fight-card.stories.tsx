import preview from "#.storybook/preview.tsx";
import { SKIRMISH, SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { GLUTTON, GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { FightCard } from "@/web/features/fights/fight-card.tsx";

const ENDED = new Date("2026-03-02T09:00:00Z");
const IDLE = { fight: undefined, finished: undefined, needsHealing: false };

const meta = preview.meta({
  component: FightCard,
  args: { view: IDLE },
});

export const ActiveLiveFight = meta.story({
  args: { view: { ...IDLE, fight: SKIRMISH_IN_PROGRESS } },
});

export const ActiveCorrespondenceFight = meta.story({
  args: {
    view: {
      ...IDLE,
      fight: {
        ...SKIRMISH_IN_PROGRESS,
        mode: "correspondence",
        monster: TROGLODYTE,
        hitPointsLeft: 9.5,
        fighterCount: 1,
      },
    },
  },
});

export const SlainResult = meta.story({
  args: {
    view: {
      ...IDLE,
      finished: {
        id: SKIRMISH,
        monster: GNOME,
        result: {
          outcome: "slaying",
          experience: GNOME.prize.experience,
          health: 0,
          endedAt: ENDED,
        },
      },
    },
  },
});

export const DefeatedResult = meta.story({
  args: {
    view: {
      fight: undefined,
      finished: {
        id: SKIRMISH,
        monster: GLUTTON,
        result: { outcome: "defeated", experience: 0, health: -12, endedAt: ENDED },
      },
      needsHealing: true,
    },
  },
});

export const FledResult = meta.story({
  args: {
    view: {
      ...IDLE,
      finished: {
        id: SKIRMISH,
        monster: GLUTTON,
        result: { outcome: "fled", experience: 0, health: -4, endedAt: ENDED },
      },
    },
  },
});

export const IdleResult = meta.story({
  args: {
    view: {
      ...IDLE,
      finished: {
        id: SKIRMISH,
        monster: GLUTTON,
        result: { outcome: "idle", experience: 0, health: -4, endedAt: ENDED },
      },
    },
  },
});

export const Idle = meta.story({});
