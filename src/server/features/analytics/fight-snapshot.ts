import type { FightId, FightOutcome } from "@/domain/features/fights/fight.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

interface FightSnapshot {
  readonly fightId: FightId | null;
  readonly monster: string | null;
  readonly monsterHealth: number | null;
  readonly playerHealth: number | null;
  readonly fightState: "fighting" | FightOutcome | null;
  readonly fightEndedAt: Date | null;
}

const NO_SNAPSHOT: FightSnapshot = {
  fightId: null,
  monster: null,
  monsterHealth: null,
  playerHealth: null,
  fightState: null,
  fightEndedAt: null,
};

function snapshotOf({ fight, fightResult, health }: Activity): FightSnapshot {
  if (fight !== undefined) {
    return {
      fightId: fight.id,
      monster: fight.monster.id,
      monsterHealth: fight.hitPointsLeft,
      playerHealth: health,
      fightState: "fighting",
      fightEndedAt: null,
    };
  }
  if (fightResult === undefined) {
    return { ...NO_SNAPSHOT, playerHealth: health };
  }
  const { fightId, monster, outcome, endedAt } = fightResult;
  return {
    fightId,
    monster: monster.id,
    monsterHealth: outcome === "slaying" ? 0 : null,
    playerHealth: health,
    fightState: outcome,
    fightEndedAt: endedAt,
  };
}

// readActivityNow has already logged its failure.
async function readFightSnapshot(user: UserId): Promise<FightSnapshot> {
  try {
    return snapshotOf(await readActivityNow(user));
  } catch {
    return NO_SNAPSHOT;
  }
}

export type { FightSnapshot };
export { readFightSnapshot };
