import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishId, SkirmishOutcome } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

interface FightSnapshot {
  readonly fightId: SkirmishId | null;
  readonly monster: string | null;
  readonly monsterHealth: number | null;
  readonly playerHealth: number | null;
  readonly fightState: "fighting" | SkirmishOutcome | null;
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

function snapshotOf({ skirmish, health }: Activity): FightSnapshot {
  if (skirmish === undefined) {
    return { ...NO_SNAPSHOT, playerHealth: health };
  }
  const { id, monster, hitPointsLeft, result } = skirmish;
  const snapshot = { fightId: id, monster: monster.id, playerHealth: health };
  if (result === undefined) {
    return {
      ...snapshot,
      monsterHealth: hitPointsLeft,
      fightState: "fighting",
      fightEndedAt: null,
    };
  }
  return {
    ...snapshot,
    monsterHealth: result.outcome === "slaying" ? 0 : null,
    fightState: result.outcome,
    fightEndedAt: result.endedAt,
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
