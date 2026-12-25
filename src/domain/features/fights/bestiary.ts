import type { Monster } from "@/domain/features/fights/monsters.ts";

interface BestiaryRow {
  readonly monster: Monster;
  readonly locked: boolean;
  readonly slayings: number;
}

export type { BestiaryRow };
