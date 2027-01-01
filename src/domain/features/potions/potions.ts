import { z } from "zod";
import { POTION_KINDS, POTIONS_PER_PURCHASE } from "@/shared/constants/potions.ts";

const POTION_KIND = z.enum(POTION_KINDS);
type PotionKind = z.infer<typeof POTION_KIND>;

interface Potion {
  readonly kind: PotionKind;
  readonly price: number;
  readonly restores: number;
}

type PotionCounts = Readonly<Record<PotionKind, number>>;

const PURCHASE = z
  .record(POTION_KIND, z.number().int().min(0).max(POTIONS_PER_PURCHASE))
  .refine((counts) => Object.values(counts).some((count) => count > 0));

interface GoldDrop {
  readonly oneIn: number;
  readonly least: number;
  readonly most: number;
}

export type { GoldDrop, Potion, PotionCounts, PotionKind };
export { POTION_KIND, PURCHASE };
