import { z } from "zod";
import { POTION_KINDS } from "@/shared/constants/potions.ts";

const POTION_KIND = z.enum(POTION_KINDS);
type PotionKind = z.infer<typeof POTION_KIND>;

interface Potion {
  readonly kind: PotionKind;
  readonly price: number;
  readonly restores: number;
}

type PotionCounts = Readonly<Record<PotionKind, number>>;

/** The gold that one piece of work earns. Every whole number from least to most is equally likely. */
interface GoldDrop {
  readonly least: number;
  readonly most: number;
}

export type { GoldDrop, Potion, PotionCounts, PotionKind };
export { POTION_KIND };
