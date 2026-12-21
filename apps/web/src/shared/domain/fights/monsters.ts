import { z } from "zod";

const MONSTER_ID = z.enum([
  "gnome",
  "glutton",
  "troglodyte",
  "parasite",
  "ifrit",
  "daemon",
]);

type MonsterId = z.infer<typeof MONSTER_ID>;

interface DamageKinds {
  readonly recurring: number;
  readonly oneOff: number;
  readonly words: number;
}

interface WordShortfall {
  readonly goal: number;
}

type Weakness = "any-check-off" | "recurring-check-off" | "essay-words";

interface Monster {
  readonly weakness: Weakness;
  readonly id: MonsterId;
  readonly name: string;
  readonly circle: number;
  readonly missedRecurring: number;
  readonly bite: number;
  readonly wordShortfall?: WordShortfall;
  readonly hitPoints: number;
  readonly badge: "alarm-clock" | "sprint" | "quill-ink";
}

const SHORTFALL_WORDS_PER_DAMAGE = 50;

const DAMAGE_BY_WEAKNESS: Readonly<Record<Weakness, DamageKinds>> = {
  "any-check-off": { recurring: 2, oneOff: 2, words: 0 },
  "recurring-check-off": { recurring: 2, oneOff: 0, words: 0 },
  "essay-words": { recurring: 0, oneOff: 0, words: 2 },
};

const MONSTERS: readonly Monster[] = [
  {
    id: "gnome",
    name: "Gnome",
    circle: 1,
    weakness: "any-check-off",
    missedRecurring: 0,
    bite: 7,
    hitPoints: 6,
    badge: "sprint",
  },
  {
    id: "glutton",
    name: "Glutton",
    circle: 6,
    weakness: "recurring-check-off",
    missedRecurring: 4,
    bite: 0,
    hitPoints: 9,
    badge: "alarm-clock",
  },
  {
    id: "troglodyte",
    name: "Troglodyte",
    circle: 11,
    weakness: "essay-words",
    missedRecurring: 0,
    bite: 0,
    wordShortfall: { goal: 350 },
    hitPoints: 15,
    badge: "quill-ink",
  },
  {
    id: "parasite",
    name: "Parasite",
    circle: 16,
    weakness: "any-check-off",
    missedRecurring: 0,
    bite: 14,
    hitPoints: 24,
    badge: "sprint",
  },
  {
    id: "ifrit",
    name: "Ifrit",
    circle: 21,
    weakness: "recurring-check-off",
    missedRecurring: 7,
    bite: 0,
    hitPoints: 30,
    badge: "alarm-clock",
  },
  {
    id: "daemon",
    name: "Daemon",
    circle: 26,
    weakness: "essay-words",
    missedRecurring: 0,
    bite: 0,
    wordShortfall: { goal: 700 },
    hitPoints: 45,
    badge: "quill-ink",
  },
];

function monsterById(id: string): Monster | undefined {
  return MONSTERS.find((monster) => monster.id === id);
}

function damageMultipliers(monster: Monster): DamageKinds {
  return DAMAGE_BY_WEAKNESS[monster.weakness];
}

function canHit(monster: Monster, work: DamageKinds): boolean {
  const { recurring, oneOff, words } = damageMultipliers(monster);
  return (
    (recurring > 0 && work.recurring > 0) ||
    (oneOff > 0 && work.oneOff + work.recurring > 0) ||
    (words > 0 && work.words > 0)
  );
}

function countsWords(monster: Monster): boolean {
  return monster.weakness === "essay-words";
}

function shortfallDamage({ goal }: WordShortfall, words: number): number {
  return Math.ceil(Math.max(0, goal - words) / SHORTFALL_WORDS_PER_DAMAGE);
}

export type { DamageKinds, Monster, MonsterId, Weakness };
export {
  canHit,
  countsWords,
  damageMultipliers,
  MONSTER_ID,
  MONSTERS,
  monsterById,
  SHORTFALL_WORDS_PER_DAMAGE,
  shortfallDamage,
};
