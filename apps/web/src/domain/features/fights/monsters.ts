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

export type { DamageKinds, Monster, MonsterId, Weakness, WordShortfall };
export { MONSTER_ID };
