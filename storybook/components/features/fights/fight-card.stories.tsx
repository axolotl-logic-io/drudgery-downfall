import preview from "#.storybook/preview.tsx";
import {
  GLUTTON,
  GNOME,
  TROGLODYTE,
} from "#tests/shared/fight-view-test-kit.ts";
import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";

const FIGHT = FIGHT_ID.parse("11111111-1111-4111-8111-111111111111");

const ENDED = new Date("2026-03-02T09:00:00Z");

const meta = preview.meta({
  component: FightCard,
});

export const ActiveFight = meta.story({
  args: {
    view: {
      fight: {
        id: FIGHT,
        monster: TROGLODYTE,
        hitPointsLeft: 9.5,
      },
      result: undefined,
      needsHealing: false,
    },
  },
});

export const SlainResult = meta.story({
  args: {
    view: {
      fight: undefined,
      result: {
        fightId: FIGHT,
        outcome: "slaying",
        monster: GNOME,
        endedAt: ENDED,
        experience: GNOME.hitPoints,
        health: 0,
      },
      needsHealing: false,
    },
  },
});

export const DefeatedResult = meta.story({
  args: {
    view: {
      fight: undefined,
      result: {
        fightId: FIGHT,
        outcome: "defeated",
        monster: GLUTTON,
        endedAt: ENDED,
        experience: 0,
        health: -12,
      },
      needsHealing: true,
    },
  },
});

export const FledResult = meta.story({
  args: {
    view: {
      fight: undefined,
      result: {
        fightId: FIGHT,
        outcome: "fled",
        monster: GLUTTON,
        endedAt: ENDED,
        experience: 0,
        health: -4,
      },
      needsHealing: false,
    },
  },
});

export const Idle = meta.story({
  args: {
    view: {
      fight: undefined,
      result: undefined,
      needsHealing: false,
    },
  },
});
