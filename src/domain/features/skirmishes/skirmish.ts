import { z } from "zod";
import type { SkirmishMonster } from "@/domain/features/fights/monsters.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import { oneLine } from "@/domain/shared/one-line-text.ts";
import {
  LONGEST_SKIRMISH_MINUTES,
  NICKNAME_MAX,
  SHORTEST_SKIRMISH_WORK_MINUTES,
  SKIRMISH_CODE_CHARACTERS,
  SKIRMISH_CODE_LENGTH,
  type SKIRMISH_OUTCOMES,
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

type SkirmishOutcome = (typeof SKIRMISH_OUTCOMES)[number];

interface SkirmishResult {
  readonly outcome: SkirmishOutcome;
  readonly endedAt: Date;
}

/** A finished task that hurts the monster. */
interface SkirmishHit {
  readonly at: Date;
  readonly cadence: Cadence | undefined;
}

/** What decides how a skirmish goes. */
interface SkirmishFacts<Hit extends SkirmishHit = SkirmishHit> extends TimerDurations {
  readonly monster: SkirmishMonster;
  readonly startedAt: Date;
  readonly hits: readonly Hit[];
  readonly result: SkirmishResult | undefined;
}

interface Stay {
  readonly joinedAt: Date;
  readonly leftAt: Date | null;
}

interface JoinedSkirmish extends SkirmishFacts<SkirmishHit & { readonly isOwn: boolean }> {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly stays: readonly Stay[];
  readonly isRemoved: boolean;
}

interface SkirmishState<Hit extends SkirmishHit = SkirmishHit> {
  readonly round: number;
  readonly hitPointsLeft: number;
  /** Every break that has ended while the monster was alive. */
  readonly attacks: readonly SkirmishAttack[];
  readonly nextAttack: SkirmishAttack;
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
  SkirmishAttack,
  SkirmishCode,
  SkirmishFacts,
  SkirmishHit,
  SkirmishId,
  SkirmishOutcome,
  SkirmishResult,
  SkirmishState,
  Stay,
};
export { FIGHTER_ID, NICKNAME, SKIRMISH_CODE, SKIRMISH_DURATION_FIELDS, SKIRMISH_ID };
