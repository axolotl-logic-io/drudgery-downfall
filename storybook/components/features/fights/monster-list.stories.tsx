import preview from "#.storybook/preview.tsx";
import { MINOTAUR } from "#storybook/shared/skirmishes.ts";
import { GLUTTON, GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FightChoicesView } from "@/shared/features/fights/fight-choices-view.ts";
import { MonsterList } from "@/web/features/fights/monster-list.tsx";

const SLAYINGS: ReadonlyMap<Monster, number> = new Map([
  [GNOME, 4],
  [GLUTTON, 1],
  [TROGLODYTE, 0],
  [MINOTAUR, 0],
]);

const VIEW: FightChoicesView = {
  monsters: [...SLAYINGS].map(([monster, slayings]) => ({ monster, locked: false, slayings })),
  lockedCircles: MONSTERS.filter((monster) => !SLAYINGS.has(monster)).map(({ circle }) => circle),
  work: { recurring: 3, oneOff: 5, words: 420 },
  obstacle: undefined,
};

const meta = preview.meta({
  component: MonsterList,
  args: { mode: "live", view: VIEW },
});

export const Live = meta.story({});

export const Correspondence = meta.story({ args: { mode: "correspondence" } });

export const WithoutRecurringTasks = meta.story({
  args: { view: { ...VIEW, work: { recurring: 0, oneOff: 5, words: 0 } } },
});

export const WithoutHealth = meta.story({ args: { view: { ...VIEW, obstacle: "no-health" } } });

export const DuringFight = meta.story({ args: { view: { ...VIEW, obstacle: "fighting" } } });
