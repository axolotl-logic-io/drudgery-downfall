import type { GoldDrop, Potion } from "@/domain/features/potions/potions.ts";

const POTIONS: readonly Potion[] = [
  { kind: "healing", price: 50, restores: 20 },
  { kind: "resurrection", price: 120, restores: 50 },
];

const GOLD_DROP: GoldDrop = { least: 1, most: 15 };

const WORDS_PER_GOLD_DROP = 100;
const WRITING_GOLD_DROP: GoldDrop = { least: 1, most: 5 };

export { GOLD_DROP, POTIONS, WORDS_PER_GOLD_DROP, WRITING_GOLD_DROP };
