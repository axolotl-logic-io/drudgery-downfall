import type {
  DamageKinds,
  Monster,
  MonsterId,
  Weakness,
} from "@/domain/features/fights/monsters.ts";

const WORDS_PER_HIT = 100;
const SHORTFALL_WORDS_PER_DAMAGE = 50;

const DAMAGE_BY_WEAKNESS: Readonly<Record<Weakness, DamageKinds>> = {
  "any-check-off": { checkOffs: 2, words: 0 },
  "essay-words": { checkOffs: 0, words: 2 },
};

/**
 * Only repeatable subgoals hurt these monsters at first. Check-offs of other
 * subgoals from before this moment stay harmless, so that old fights keep their
 * result.
 */
const ONCE_REPEATABLE_ONLY: {
  readonly monsters: readonly MonsterId[];
  readonly until: Date;
} = { monsters: ["glutton", "ifrit"], until: new Date("2027-01-02T00:00:00Z") };

const MONSTERS: readonly Monster[] = [
  {
    id: "gnome",
    name: "Bad Gnome",
    lurePrice: 10,
    weakness: "any-check-off",
    attack: 3,
    missedRecurring: 0,
    bite: 7,
    hitPoints: 6,
    prize: 2,
  },
  {
    id: "glutton",
    name: "Glutton",
    lurePrice: 30,
    weakness: "any-check-off",
    attack: 4,
    missedRecurring: 4,
    bite: 0,
    hitPoints: 9,
    prize: 3,
  },
  {
    id: "troglodyte",
    name: "Troglodyte",
    lurePrice: 50,
    weakness: "essay-words",
    attack: 4,
    missedRecurring: 0,
    bite: 0,
    wordShortfall: { goal: 350 },
    hitPoints: 15,
    prize: 5,
  },
  {
    id: "minotaur",
    name: "Minotaur",
    lurePrice: 75,
    weakness: "any-check-off",
    attack: 5,
    missedRecurring: 0,
    bite: 10,
    hitPoints: 30,
    prize: 10,
  },
  {
    id: "parasite",
    name: "Nightmare",
    lurePrice: 100,
    weakness: "any-check-off",
    attack: 6,
    missedRecurring: 0,
    bite: 14,
    hitPoints: 24,
    prize: 8,
  },
  {
    id: "cyclops",
    name: "Cyclops",
    lurePrice: 150,
    weakness: "any-check-off",
    attack: 5,
    missedRecurring: 0,
    bite: 10,
    hitPoints: 120,
    prize: 15,
  },
  {
    id: "ifrit",
    name: "Ifrit",
    lurePrice: 200,
    weakness: "any-check-off",
    attack: 7,
    missedRecurring: 7,
    bite: 0,
    hitPoints: 30,
    prize: 10,
  },
  {
    id: "hydra",
    name: "Hydra",
    lurePrice: 300,
    weakness: "any-check-off",
    attack: 8,
    missedRecurring: 0,
    bite: 12,
    hitPoints: 300,
    prize: 25,
  },
  {
    id: "daemon",
    name: "Hell King",
    lurePrice: 400,
    weakness: "essay-words",
    attack: 8,
    missedRecurring: 0,
    bite: 0,
    wordShortfall: { goal: 700 },
    hitPoints: 45,
    prize: 15,
  },
];

export {
  DAMAGE_BY_WEAKNESS,
  MONSTERS,
  ONCE_REPEATABLE_ONLY,
  SHORTFALL_WORDS_PER_DAMAGE,
  WORDS_PER_HIT,
};
