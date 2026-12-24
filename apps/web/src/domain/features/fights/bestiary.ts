import type { Monster } from "@/domain/features/fights/monsters.ts";

// A monster, whether the user has yet to reach its circle, and how many times
// they have slain it.
interface BestiaryRow {
  readonly monster: Monster;
  readonly locked: boolean;
  readonly slayings: number;
}

export type { BestiaryRow };
