import type { Monster } from "@/domain/features/fights/monsters.ts";

interface BestiaryRow {
  readonly monster: Monster;
  /** The user hasn't bought its lure. */
  readonly locked: boolean;
  readonly slayings: number;
}

export type { BestiaryRow };
