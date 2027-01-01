import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { Potion, PotionKind } from "@/domain/features/potions/potions.ts";

function potionByKind(kind: PotionKind): Potion {
  const potion = POTIONS.find((sold) => sold.kind === kind);
  if (potion === undefined) {
    throw new Error(`The store doesn't sell ${kind}`);
  }
  return potion;
}

/** The potion that helps someone at this health, if any does. */
function potionFor(health: number): PotionKind | undefined {
  if (health === 0) {
    return "resurrection";
  }
  return health < MAX_HEALTH ? "healing" : undefined;
}

/** The health that a potion would restore, or 0 if it does nothing. */
function restoredBy({ kind, restores }: Potion, health: number): number {
  return potionFor(health) === kind ? Math.min(restores, MAX_HEALTH - health) : 0;
}

export { potionByKind, potionFor, restoredBy };
