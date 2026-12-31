import { z } from "zod";

const MONSTER_ID = z.enum([
  "gnome",
  "glutton",
  "troglodyte",
  "parasite",
  "ifrit",
  "daemon",
  "minotaur",
  "cyclops",
  "hydra",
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

interface Prize {
  readonly experience: number;
  readonly gold: number;
}

/** What makes a monster one that people fight together. */
interface SkirmishTraits {
  readonly attack: number;
  readonly suggestedFighters: number;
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
  readonly prize: Prize;
  readonly skirmish?: SkirmishTraits;
}

type SkirmishMonster = Monster & Required<Pick<Monster, "skirmish">>;

export type { DamageKinds, Monster, MonsterId, Prize, SkirmishMonster, Weakness, WordShortfall };
export { MONSTER_ID };
