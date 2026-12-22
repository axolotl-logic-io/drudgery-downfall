import { z } from "zod";
import type { Monster } from "@/domain/fights/monsters.ts";
import type { GrimoireId } from "@/domain/ids.ts";

const FIGHT_ID = z.guid().brand<"FightId">();
type FightId = z.infer<typeof FIGHT_ID>;

interface GrimoireRef {
  readonly id: GrimoireId;
  readonly name: string;
}

type FightOutcome = "slaying" | "defeated" | "fled";

// A user's fight as stored: when they joined it, and when and why they
// left. A fight keeps its database slot until closedAt.
interface Fight {
  readonly id: FightId;
  readonly monster: Monster;
  readonly fledAt: Date | null;
  readonly closedAt: Date | null;
  readonly joinedAt: Date;
  readonly leftAt: Date | null;
  readonly reason: "fled" | "closed" | "removed" | "release" | null;
}

interface FightInProgress {
  readonly id: FightId;
  readonly monster: Monster;
  readonly hitPointsLeft: number;
  readonly wordsToday: number;
  readonly checkOffsToday: number;
  readonly healingToday: number;
}

export type { Fight, FightId, FightInProgress, FightOutcome, GrimoireRef };
export { FIGHT_ID };
