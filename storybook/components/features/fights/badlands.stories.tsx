import preview from "#.storybook/preview.tsx";
import { MINOTAUR, SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { GLUTTON, GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { isSkirmishMonster } from "@/rules/features/fights/monsters.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { Badlands } from "@/web/features/fights/badlands.tsx";

const SLAYINGS: ReadonlyMap<Monster, number> = new Map([
  [GNOME, 4],
  [GLUTTON, 1],
  [TROGLODYTE, 0],
  [MINOTAUR, 0],
]);

function bestiaryOf(monsters: readonly Monster[]): BadlandsView["fightMonsters"] {
  return {
    withinReach: monsters
      .filter((monster) => SLAYINGS.has(monster))
      .map((monster) => ({ monster, locked: false, slayings: SLAYINGS.get(monster) ?? 0 })),
    lockedCircles: monsters.filter((monster) => !SLAYINGS.has(monster)).map(({ circle }) => circle),
  };
}

const VIEW: BadlandsView = {
  fight: undefined,
  skirmish: undefined,
  fightMonsters: bestiaryOf(MONSTERS.filter((monster) => !isSkirmishMonster(monster))),
  skirmishMonsters: bestiaryOf(MONSTERS.filter(isSkirmishMonster)),
  work: { recurring: 3, oneOff: 5, words: 420 },
  needsHealing: false,
};

const meta = preview.meta({
  component: Badlands,
  args: { view: VIEW },
});

export const Available = meta.story({});

export const ActiveFight = meta.story({
  args: {
    view: {
      ...VIEW,
      fight: {
        id: FIGHT_ID.parse("11111111-1111-4111-8111-111111111112"),
        monster: GLUTTON,
        hitPointsLeft: 5,
      },
    },
  },
});

export const ActiveSkirmish = meta.story({
  args: { view: { ...VIEW, skirmish: SKIRMISH_IN_PROGRESS } },
});

export const BlockedWithoutHealth = meta.story({
  args: {
    view: { ...VIEW, work: { recurring: 2, oneOff: 0, words: 0 }, needsHealing: true },
  },
});
