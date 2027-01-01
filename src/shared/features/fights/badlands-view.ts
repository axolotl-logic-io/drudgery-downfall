import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { DamageKinds } from "@/domain/features/fights/monsters.ts";

/** What someone who isn't in a fight can choose from. */
interface BadlandsView {
  readonly monsters: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
  readonly work: DamageKinds;
  readonly needsHealing: boolean;
}

export type { BadlandsView };
