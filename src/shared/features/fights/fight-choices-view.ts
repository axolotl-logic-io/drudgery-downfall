import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { DamageKinds, Monster } from "@/domain/features/fights/monsters.ts";

/** What keeps someone from starting a fight. */
type FightObstacle = "fighting" | "no-health";

/** What someone can choose from when they start a fight. */
interface FightChoicesView {
  readonly monsters: readonly BestiaryRow[];
  /** The monsters whose lures they don't own. */
  readonly locked: readonly Monster[];
  readonly work: DamageKinds;
  readonly obstacle: FightObstacle | undefined;
}

export type { FightChoicesView, FightObstacle };
