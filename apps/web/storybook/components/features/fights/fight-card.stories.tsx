import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { STREAKS_ID } from "@/components/features/streaks/streaks-id.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  GLUTTON,
  GNOME,
  TROGLODYTE,
} from "../../../../tests/shared/fight-view-test-kit.ts";

const FIGHT = FIGHT_ID.parse("11111111-1111-4111-8111-111111111111");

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
        wordsToday: 275,
        checkOffsToday: 2,
        healingToday: 6,
      },
      result: undefined,
      blockers: [],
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
        experience: GNOME.hitPoints,
        health: 0,
      },
      blockers: [],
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
        experience: 0,
        health: -12,
      },
      blockers: [
        {
          text: FIGHTS_COPY.noHealth,
          action: { label: FIGHTS_COPY.healAction, href: `/#${STREAKS_ID}` },
        },
      ],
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
        experience: 0,
        health: -4,
      },
      blockers: [],
    },
  },
});

export const Idle = meta.story({
  args: {
    view: {
      fight: undefined,
      result: undefined,
      blockers: [],
    },
  },
});
