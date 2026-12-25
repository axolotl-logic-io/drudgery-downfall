import { z } from "zod";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FIGHT_FIELDS } from "@/server/features/fights/fight-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const FIGHT_ID = z.guid().brand<"FightId">();
type FightId = z.infer<typeof FIGHT_ID>;

const FIGHT_OUTCOME = z.enum(["slaying", "defeated", "fled"]);
type FightOutcome = z.infer<typeof FIGHT_OUTCOME>;

// How a fight ended, as fights.result holds it. Nothing changes it afterwards.
const SAVED_RESULT = z.object({
  outcome: FIGHT_OUTCOME,
  endedAt: z.iso.datetime().transform((value) => new Date(value)),
  experience: z.number(),
  // The health the fight took, as a negative change.
  health: z.number(),
  // What the user dealt the monster.
  damage: z.number(),
  // The user's health right after the fight, and all their healing until then.
  healthAfter: z.number(),
  healing: z.number(),
});
type SavedResult = z.infer<typeof SAVED_RESULT>;

// A user's fight as stored. A fight keeps its database slot until closedAt.
type Fight = Row<typeof FIGHT_FIELDS> & { readonly monster: Monster };

interface FightInProgress {
  readonly id: FightId;
  readonly monster: Monster;
  readonly hitPointsLeft: number;
}

export type { Fight, FightId, FightInProgress, FightOutcome, SavedResult };
export { FIGHT_ID, SAVED_RESULT };
