import { z } from "zod";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import { oneLine } from "@/domain/shared/one-line-text.ts";
import {
  LONGEST_SKIRMISH_MINUTES,
  NICKNAME_MAX,
  SHORTEST_SKIRMISH_WORK_MINUTES,
  SKIRMISH_CODE_CHARACTERS,
  SKIRMISH_CODE_LENGTH,
  SKIRMISH_OUTCOMES,
} from "@/shared/constants/skirmishes.ts";

const SKIRMISH_ID = z.guid().brand<"SkirmishId">();
type SkirmishId = z.infer<typeof SKIRMISH_ID>;

/** One person's place in a skirmish. Someone who joins again gets a new one. */
const FIGHTER_ID = z.guid().brand<"FighterId">();
type FighterId = z.infer<typeof FIGHTER_ID>;

const SKIRMISH_CODE = z
  .string()
  .trim()
  .toUpperCase()
  .regex(new RegExp(`^[${SKIRMISH_CODE_CHARACTERS}]{${SKIRMISH_CODE_LENGTH}}$`, "u"))
  .brand<"SkirmishCode">();
type SkirmishCode = z.infer<typeof SKIRMISH_CODE>;

const NICKNAME: z.ZodString = oneLine(NICKNAME_MAX);

const SKIRMISH_DURATION_FIELDS: {
  readonly workMinutes: z.ZodCoercedNumber;
  readonly breakMinutes: z.ZodCoercedNumber;
} = {
  workMinutes: z.coerce
    .number()
    .int()
    .min(SHORTEST_SKIRMISH_WORK_MINUTES)
    .max(LONGEST_SKIRMISH_MINUTES),
  breakMinutes: z.coerce.number().int().min(1).max(LONGEST_SKIRMISH_MINUTES),
};

const SKIRMISH_OUTCOME = z.enum(SKIRMISH_OUTCOMES);
type SkirmishOutcome = z.infer<typeof SKIRMISH_OUTCOME>;

/**
 * How a correspondence fight went for one fighter. It's saved before their work
 * changes, so a change to old work can't change a finished fight.
 */
const STAY_RESULT = z.object({
  outcome: SKIRMISH_OUTCOME,
  endedAt: z.iso.datetime().transform((value) => new Date(value)),
  experience: z.number(),
  health: z.number(),
  damage: z.number(),
  healthAfter: z.number(),
});
type StayResult = z.infer<typeof STAY_RESULT>;

interface SkirmishResult {
  readonly outcome: SkirmishOutcome;
  readonly endedAt: Date;
}

/** A finished task or new words that hurt the monster. */
interface SkirmishHit {
  readonly at: Date;
  readonly damage: number;
}

/** What decides how a skirmish goes. */
interface SkirmishFacts<Hit extends SkirmishHit = SkirmishHit> {
  readonly monster: Monster;
  /**
   * The timer of a live fight, whose monster attacks after each break. A
   * correspondence fight has none: its monster attacks each fighter at midnight.
   */
  readonly timer: TimerDurations | undefined;
  readonly startedAt: Date;
  readonly hits: readonly Hit[];
  readonly result: SkirmishResult | undefined;
}

interface Stay {
  readonly joinedAt: Date;
  readonly leftAt: Date | null;
}

interface OwnStay extends Stay {
  readonly id: FighterId;
  readonly result: StayResult | null;
}

interface JoinedSkirmish extends SkirmishFacts<SkirmishHit & { readonly isOwn: boolean }> {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly stays: readonly OwnStay[];
  /** When the other fighters were in the fight. */
  readonly companions: readonly Stay[];
  readonly isRemoved: boolean;
}

interface SkirmishState<Hit extends SkirmishHit = SkirmishHit> {
  /** A correspondence fight has no rounds. */
  readonly round: number | undefined;
  readonly hitPointsLeft: number;
  /** Every break that has ended while the monster was alive. */
  readonly attacks: readonly SkirmishAttack[];
  readonly nextAttack: SkirmishAttack | undefined;
  readonly result: SkirmishResult | undefined;
  readonly lastHit: Hit | undefined;
}

interface SkirmishAttack {
  readonly round: number;
  readonly breakStartedAt: Date;
  readonly at: Date;
}

export type {
  FighterId,
  JoinedSkirmish,
  OwnStay,
  SkirmishAttack,
  SkirmishCode,
  SkirmishFacts,
  SkirmishHit,
  SkirmishId,
  SkirmishOutcome,
  SkirmishResult,
  SkirmishState,
  Stay,
  StayResult,
};
export { FIGHTER_ID, NICKNAME, SKIRMISH_CODE, SKIRMISH_DURATION_FIELDS, SKIRMISH_ID, STAY_RESULT };
