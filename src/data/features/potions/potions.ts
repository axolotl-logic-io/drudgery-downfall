import type { GoldDrop, Potion } from "@/domain/features/potions/potions.ts";

const POTIONS: readonly Potion[] = [
  { kind: "healing", price: 50, restores: 20 },
  { kind: "resurrection", price: 120, restores: 50 },
];

const GOLD_DROP: GoldDrop = { oneIn: 3, least: 5, most: 15 };

export { GOLD_DROP, POTIONS };
