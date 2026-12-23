// What the feedback notices compare before and after an action: the user's
// running totals and the monsters they hurt or slew. The browser imports this
// module, so it imports nothing server-only.
import type { Monster } from "@/domain/features/fights/monsters.ts";

interface MonsterDamage {
  readonly monster: Pick<Monster, "id" | "name">;
  readonly amount: number;
}

interface MonsterSlayings {
  readonly monster: Pick<Monster, "id" | "name">;
  readonly count: number;
}

// Running totals a notice can compare before and after an action: the
// user's experience, how many check-offs and word saves they have made, the
// health their check-offs restored, the damage they dealt each monster and
// how many times they have slain each one.
interface FeedbackTotals {
  readonly experience: number;
  readonly checkOffs: number;
  readonly wordSaves: number;
  readonly healing: number;
  readonly damage: readonly MonsterDamage[];
  readonly slain: readonly MonsterSlayings[];
}

export type { FeedbackTotals, MonsterDamage, MonsterSlayings };
