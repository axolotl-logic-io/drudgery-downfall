import { Badlands } from "@/client/features/fights/badlands.tsx";
import type { BestiaryRow } from "@/shared/domain/fights/bestiary.ts";
import { FIGHT_ID } from "@/shared/domain/fights/fight.ts";
import {
  MONSTERS,
  type Monster,
  type MonsterId,
  monsterById,
} from "@/shared/domain/fights/monsters.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import preview from "../../../../.storybook/preview.tsx";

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
const FIGHT = FIGHT_ID.parse("11111111-1111-4111-8111-111111111112");
const RECENT_SLAY: LocalDate = "2026-12-16";

const WITHIN_REACH: readonly BestiaryRow[] = [
  {
    monster: SKELETON,
    locked: false,
    slayings: { count: 4, date: RECENT_SLAY },
    mastery: 4,
  },
  {
    monster: GHOUL,
    locked: false,
    slayings: { count: 1, date: RECENT_SLAY },
    mastery: 1,
  },
  {
    monster: DRAUGR,
    locked: false,
    slayings: undefined,
    mastery: 0,
  },
];

const LOCKED_CIRCLES: readonly number[] = MONSTERS.slice(
  WITHIN_REACH.length,
).map(({ circle }) => circle);

const FULL_WORK = { recurring: 3, oneOff: 5, words: 420 };

const meta = preview.meta({
  title: "Features/Fights/Badlands",
  component: Badlands,
  tags: ["autodocs"],
});

export const Available = meta.story({
  args: {
    view: {
      fight: undefined,
      withinReach: WITHIN_REACH,
      lockedCircles: LOCKED_CIRCLES,
      work: FULL_WORK,
      blockers: [],
    },
  },
});

export const ActiveFight = meta.story({
  args: {
    view: {
      fight: {
        id: FIGHT,
        monster: GHOUL,
        hitPointsLeft: 5,
        wordsToday: 0,
        checkOffsToday: 2,
        healingToday: 6,
      },
      withinReach: WITHIN_REACH,
      lockedCircles: LOCKED_CIRCLES,
      work: FULL_WORK,
      blockers: [],
    },
  },
});

export const BlockedWithoutHealth = meta.story({
  args: {
    view: {
      fight: undefined,
      withinReach: WITHIN_REACH,
      lockedCircles: LOCKED_CIRCLES,
      work: { recurring: 2, oneOff: 0, words: 0 },
      blockers: [
        {
          text: FIGHTS_COPY.noHealth,
          action: { label: FIGHTS_COPY.healAction, href: `/#${STREAKS_ID}` },
        },
      ],
    },
  },
});
