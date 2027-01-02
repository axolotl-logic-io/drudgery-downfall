import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { DamageKinds, Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import type { EventKind } from "@/domain/features/health/event-kind.ts";
import type { FeedbackTotals } from "@/domain/features/health/feedback-totals.ts";
import type { PotionCounts } from "@/domain/features/potions/potions.ts";
import type {
  FighterId,
  JoinedSkirmish,
  SkirmishCode,
  SkirmishId,
  SkirmishResult,
  StayResult,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { WORD_FIELDS } from "@/server/features/health/word-fact-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

interface RecordedEvent {
  readonly id: string;
  readonly event: EventKind;
  readonly taskKey: string;
  readonly essay: string | undefined;
  readonly cadence: Cadence | undefined;
  /** What the user earned with a check-off or with new words. */
  readonly gold: number;
  readonly gainedAt: Date;
  readonly recordedAt: Date;
  readonly timeZone: string;
  readonly open: boolean;
}

/** Health that a potion restored, or that a check-off did before potions. */
interface Healing {
  readonly at: Date;
  readonly amount: number;
}

interface WatchedTask {
  readonly key: string;
  readonly cadence: Cadence | undefined;
  /** The weekdays that it is for. */
  readonly days: readonly number[];
  /** How many times someone aims to do it in each period. */
  readonly aimTimes: number;
  readonly recurringSince: Date | undefined;
  readonly scheduledSince: Date | undefined;
  readonly createdAt: Date;
  readonly timeZone: string;
  readonly watchedFrom: Date;
  readonly done: boolean;
  readonly active: boolean;
  readonly checkOffDays: readonly LocalDate[];
}

type EssayWords = Row<typeof WORD_FIELDS>;

interface ActivityFacts {
  readonly now: Date;
  readonly since: Date;
  readonly timeZone: string;
  readonly events: readonly RecordedEvent[];
  readonly healing: readonly Healing[];
  readonly tasks: readonly WatchedTask[];
  readonly words: readonly EssayWords[];
  readonly activeEssays: number;
  readonly skirmishes: readonly JoinedSkirmish[];
}

/** What the user earned and carries, whatever their health did. */
interface Belongings {
  /** How many check-offs the user made. */
  readonly checkOffs: number;
  readonly goldFound: number;
  readonly goldSpent: number;
  readonly potions: PotionCounts;
  /** The monsters whose lures the user owns. */
  readonly lures: readonly MonsterId[];
}

interface EntryChange {
  readonly at: Date;
  readonly health: number;
}

type ActivityEntry = EntryChange &
  (
    | { readonly kind: "checking-off" | "word-save" | "healing" }
    | NightlyAttack
    | MissedDamage
    | {
        readonly kind: "skirmish-attack" | "skirmish-won";
        readonly skirmishId: SkirmishId;
        readonly monster: Monster;
      }
  );

type MissedDamage = EntryChange & {
  readonly kind: "missing";
  readonly skirmishId: SkirmishId;
};

type NightlyAttack = EntryChange & {
  readonly skirmishId: SkirmishId;
  readonly monster: Monster;
} & (
    | { readonly kind: "bite" }
    | {
        readonly kind: "word-shortfall";
        readonly words: number;
        readonly goal: number;
      }
  );

/** The skirmish that the user joined last. */
interface SkirmishPart {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly monster: Monster;
  readonly isFighting: boolean;
  /** The timer of a live fight, which its fighters' own timers follow. */
  readonly schedule: TimerSchedule | undefined;
  readonly hitPointsLeft: number;
  /** When the monster of a live fight attacks next. */
  readonly nextAttackAt: Date | undefined;
  /** How the fight went for the user, once it's over for them. */
  readonly result: SkirmishEnding | undefined;
}

interface SkirmishEnding extends SkirmishResult {
  /** The health that the monster's attacks changed. */
  readonly health: number;
}

/** What the monster of a correspondence fight did to the user at midnight. */
interface SkirmishWound {
  readonly skirmishId: SkirmishId;
  readonly at: Date;
  readonly damage: number;
}

/** An attack that brought the user to zero health. */
interface SkirmishDeath {
  readonly skirmishId: SkirmishId;
  readonly at: Date;
}

/** The gold that the user earned while they were in one fight. */
interface SkirmishGains {
  readonly skirmishId: SkirmishId;
  /** Left out unless the user was there when the monster died. */
  readonly prize: number | undefined;
  /** The prize, and everything that their work earned, whether or not it hurt the monster. */
  readonly total: number;
}

interface Activity {
  readonly bestiary: readonly BestiaryRow[];
  readonly skirmish: SkirmishPart | undefined;
  readonly skirmishDeaths: readonly SkirmishDeath[];
  readonly skirmishWounds: readonly SkirmishWound[];
  readonly skirmishGains: readonly SkirmishGains[];
  readonly fightWork: DamageKinds;
  readonly health: number;
  readonly gold: number;
  readonly potions: PotionCounts;
  readonly feedback: FeedbackTotals;
}

interface ActivityReplay {
  readonly activity: Activity;
  readonly entries: readonly ActivityEntry[];
  /** How each finished stay in a correspondence fight went. */
  readonly results: ReadonlyMap<FighterId, StayResult>;
}

export type {
  Activity,
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  Belongings,
  EssayWords,
  Healing,
  MissedDamage,
  NightlyAttack,
  RecordedEvent,
  SkirmishDeath,
  SkirmishEnding,
  SkirmishGains,
  SkirmishPart,
  SkirmishWound,
  WatchedTask,
};
