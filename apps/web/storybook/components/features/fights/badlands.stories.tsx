import { Badlands } from "@/components/features/fights/badlands.tsx";
import { STREAKS_ID } from "@/components/features/home/streaks-id.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import type { LocalDate } from "@/domain/features/streaks/streaks.ts";
import { monsterById } from "@/shared/rules/fights/monsters.ts";
import preview from "../../../../.storybook/preview.tsx";

function requireMonster(id: MonsterId): Monster {
  const monster = monsterById(id);
  if (monster === undefined) {
    throw new Error(`Missing monster fixture: ${id}`);
  }
  return monster;
}

const GNOME: Monster = requireMonster("gnome");
const GLUTTON: Monster = requireMonster("glutton");
const TROGLODYTE: Monster = requireMonster("troglodyte");
const FIGHT = FIGHT_ID.parse("11111111-1111-4111-8111-111111111112");
const RECENT_SLAY: LocalDate = "2026-12-16";

const WITHIN_REACH: readonly BestiaryRow[] = [
  {
    monster: GNOME,
    locked: false,
    slayings: { count: 4, date: RECENT_SLAY },
    mastery: 4,
  },
  {
    monster: GLUTTON,
    locked: false,
    slayings: { count: 1, date: RECENT_SLAY },
    mastery: 1,
  },
  {
    monster: TROGLODYTE,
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
        monster: GLUTTON,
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
