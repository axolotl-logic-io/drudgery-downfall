import { z } from "zod";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { FIGHT_FIELDS } from "@/server/features/fights/fight-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const FIGHT_ID = z.guid().brand<"FightId">();
type FightId = z.infer<typeof FIGHT_ID>;

interface GrimoireRef {
  readonly id: GrimoireId;
  readonly name: string;
}

type FightOutcome = "slaying" | "defeated" | "fled";

// A user's fight as stored. A fight keeps its database slot until closedAt.
type Fight = Row<typeof FIGHT_FIELDS> & { readonly monster: Monster };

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
