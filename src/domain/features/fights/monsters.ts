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

type Weakness = "any-check-off" | "recurring-check-off" | "essay-words";

interface Monster {
  readonly weakness: Weakness;
  readonly id: MonsterId;
  readonly name: string;
  readonly circle: number;
  /** The damage after each break of a live fight. */
  readonly attack: number;
  /** The damage in a correspondence fight for each recurring task that someone misses. */
  readonly missedRecurring: number;
  /** The damage at each midnight of a correspondence fight. */
  readonly bite: number;
  /** The words that someone must write each day of a correspondence fight. */
  readonly wordShortfall?: WordShortfall;
  readonly hitPoints: number;
  readonly prize: Prize;
}

export type { DamageKinds, Monster, MonsterId, Prize, Weakness, WordShortfall };
export { MONSTER_ID };
