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

/** The two kinds of work that can hurt a monster. */
interface DamageKinds {
  readonly checkOffs: number;
  readonly words: number;
}

interface WordShortfall {
  readonly goal: number;
}

type Weakness = "any-check-off" | "essay-words";

interface Monster {
  readonly weakness: Weakness;
  readonly id: MonsterId;
  readonly name: string;
  /** The gold for its lure, which unlocks the monster for good. */
  readonly lurePrice: number;
  /** The damage after each break of a live fight. */
  readonly attack: number;
  /** The damage in a correspondence fight for each recurring task that someone misses. */
  readonly missedRecurring: number;
  /** The damage at each midnight of a correspondence fight. */
  readonly bite: number;
  /** The words that someone must write each day of a correspondence fight. */
  readonly wordShortfall?: WordShortfall;
  readonly hitPoints: number;
  /** The gold for each fighter who is there when it dies. */
  readonly prize: number;
}

export type { DamageKinds, Monster, MonsterId, Weakness, WordShortfall };
export { MONSTER_ID };
