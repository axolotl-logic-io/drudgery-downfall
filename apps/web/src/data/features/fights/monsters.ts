import type {
  DamageKinds,
  Monster,
  Weakness,
} from "@/domain/features/fights/monsters.ts";

const MASTERY_SLAYINGS = 10;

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

export {
  DAMAGE_BY_WEAKNESS,
  MASTERY_SLAYINGS,
  MONSTERS,
  SHORTFALL_WORDS_PER_DAMAGE,
};
