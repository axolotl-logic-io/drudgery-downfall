import { z } from "zod";
import type { Monster } from "@/shared/domain/fights/monsters.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";

const FIGHT_ID = z.guid().brand<"FightId">();
type FightId = z.infer<typeof FIGHT_ID>;

interface GrimoireRef {
  readonly id: GrimoireId;
  readonly name: string;
}

type FightOutcome = "slaying" | "defeated" | "fled";

const FIGHTER_ID = z.guid().brand<"FighterId">();
type FighterId = z.infer<typeof FIGHTER_ID>;

interface Fighter {
  readonly id: FighterId;
  readonly joinedAt: Date;
  readonly leftAt: Date | null;
  readonly reason: "fled" | "closed" | "removed" | "release" | null;
}

interface MissedPeriods {
  readonly at: Date;
  readonly count: number;
}

interface Fight {
  readonly id: FightId;
  readonly monster: Monster;
  readonly startedAt: Date;
  readonly fledAt: Date | null;
  readonly closedAt?: Date | undefined;
  readonly fighters: readonly Fighter[];
}

interface FightInProgress {
  readonly id: FightId;
  readonly monster: Monster;
  readonly hitPointsLeft: number;
  readonly wordsToday: number;
  readonly checkOffsToday: number;
  readonly healingToday: number;
}

export type {
  Fight,
  Fighter,
  FighterId,
  FightId,
  FightInProgress,
  FightOutcome,
  GrimoireRef,
  MissedPeriods,
};
export { FIGHT_ID, FIGHTER_ID };
