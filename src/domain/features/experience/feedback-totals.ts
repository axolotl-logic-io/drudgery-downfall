import type { Monster } from "@/domain/features/fights/monsters.ts";

interface MonsterDamage {
  readonly monster: Pick<Monster, "id" | "name">;
  readonly amount: number;
}

interface MonsterSlayings {
  readonly monster: Pick<Monster, "id" | "name">;
  readonly count: number;
}

interface FeedbackTotals {
  readonly experience: number;
  readonly checkOffs: number;
  readonly wordSaves: number;
  readonly goldEarned: number;
  readonly damage: readonly MonsterDamage[];
  readonly slain: readonly MonsterSlayings[];
}

export type { FeedbackTotals, MonsterDamage, MonsterSlayings };
