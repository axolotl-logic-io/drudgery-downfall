import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { DamageKinds } from "@/domain/features/fights/monsters.ts";

/** What keeps someone from starting a fight. */
type FightObstacle = "fighting" | "no-health";

/** What someone can choose from when they start a fight. */
interface FightChoicesView {
  readonly monsters: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
  readonly work: DamageKinds;
  readonly obstacle: FightObstacle | undefined;
}

export type { FightChoicesView, FightObstacle };
