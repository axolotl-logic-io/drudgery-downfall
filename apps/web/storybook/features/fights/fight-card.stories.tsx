import { FightBlockers } from "@/client/features/fights/fight-blockers.tsx";
import { FightCard } from "@/client/features/fights/fight-card.tsx";
import { FIGHT_ID } from "@/shared/domain/fights/fight.ts";
import {
  type Monster,
  type MonsterId,
  monsterById,
} from "@/shared/domain/fights/monsters.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import preview from "../../../.storybook/preview.tsx";

function requireMonster(id: MonsterId): Monster {
  const monster = monsterById(id);
  if (monster === undefined) {
    throw new Error(`Missing monster fixture: ${id}`);
  }
  return monster;
}

const SKELETON: Monster = requireMonster("skeleton");
const GHOUL: Monster = requireMonster("ghoul");
const DRAUGR: Monster = requireMonster("draugr");
const FIGHT = FIGHT_ID.parse("11111111-1111-4111-8111-111111111111");

const meta = preview.meta({
  title: "Features/Fights/Fight Card",
  component: FightCard,
  tags: ["autodocs"],
});

export const ActiveFight = meta.story({
  args: {
    view: {
      fight: {
        id: FIGHT,
        monster: DRAUGR,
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
        monster: SKELETON,
        experience: SKELETON.hitPoints,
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
        monster: GHOUL,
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
        monster: GHOUL,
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

export const Blockers = meta.story({
  render: () => (
    <FightBlockers
      blockers={[
        {
          text: FIGHTS_COPY.noHealth,
          action: { label: FIGHTS_COPY.healAction, href: `/#${STREAKS_ID}` },
        },
        {
          text: "Add a task to a grimoire to give the fight a target.",
          action: undefined,
        },
      ]}
    />
  ),
});
