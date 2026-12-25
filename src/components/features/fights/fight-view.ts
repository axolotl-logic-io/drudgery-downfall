import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { DamageKinds } from "@/domain/features/fights/monsters.ts";
import type { Activity, FightResult } from "@/domain/features/health/health.ts";

interface FightView {
  readonly fight: FightInProgress | undefined;
  readonly result: FightResult | undefined;
  readonly work: DamageKinds;
  readonly needsHealing: boolean;
}

function fightView(activity: Activity): FightView {
  const { fight, fightResult, health } = activity;
  return {
    fight,
    result: fightResult,
    work: activity.badlandsFightWork,
    needsHealing: fight === undefined && health === 0,
  };
}

export type { FightView };
export { fightView };
