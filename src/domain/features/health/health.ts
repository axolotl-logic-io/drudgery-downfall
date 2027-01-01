import type { Experience, RecordedEventKind } from "@/domain/features/experience/experience.ts";
import type { FeedbackTotals } from "@/domain/features/experience/feedback-totals.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type {
  Fight,
  FightId,
  FightInProgress,
  FightOutcome,
  SavedResult,
} from "@/domain/features/fights/fight.ts";
import type { DamageKinds, Monster } from "@/domain/features/fights/monsters.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { WORD_FIELDS } from "@/server/features/health/word-fact-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

interface RecordedEvent {
  readonly id: string;
  readonly event: RecordedEventKind;
  readonly taskKey: string;
  readonly essay: string | undefined;
  readonly cadence: Cadence | undefined;
  readonly gainedAt: Date;
  readonly recordedAt: Date;
  readonly timeZone: string;
  readonly open: boolean;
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
  readonly receivedHealing: readonly Date[];
  readonly tasks: readonly WatchedTask[];
  readonly words: readonly EssayWords[];
  readonly activeEssays: number;
  readonly fights: readonly Fight[];
}

interface EntryChange {
  readonly at: Date;
  readonly health: number;
  readonly experience: number;
}

type ActivityEntry = EntryChange &
  (
    | {
        readonly kind: "checking-off" | "word-save";
        readonly hits: readonly Hit[];
      }
    | { readonly kind: "healing" }
    | NightlyAttack
    | MissedDamage
    | {
        readonly kind: "fight-started" | FightOutcome;
        readonly fightId: FightId;
        readonly monster: Monster;
      }
  );

interface Hit {
  readonly damage: number;
  readonly monster: Monster;
}

type MissedDamage = EntryChange & {
  readonly kind: "missing";
  readonly fightId: FightId;
};

type NightlyAttack = EntryChange & {
  readonly fightId: FightId;
  readonly monster: Monster;
} & (
    | { readonly kind: "bite" }
    | {
        readonly kind: "word-shortfall";
        readonly words: number;
        readonly goal: number;
      }
  );

interface FightResult {
  readonly fightId: FightId;
  readonly monster: Monster;
  readonly outcome: FightOutcome;
  readonly endedAt: Date;
  readonly experience: number;
  readonly health: number;
}

interface Activity {
  readonly experience: Experience;
  readonly bestiary: readonly BestiaryRow[];
  readonly fight: FightInProgress | undefined;
  readonly fightResult: FightResult | undefined;
  readonly badlandsFightWork: DamageKinds;
  readonly health: number;
  readonly feedback: FeedbackTotals;
}

interface ActivityReplay {
  readonly activity: Activity;
  readonly entries: readonly ActivityEntry[];
  readonly results: ReadonlyMap<FightId, SavedResult>;
}

export type {
  Activity,
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  EssayWords,
  FightResult,
  Hit,
  MissedDamage,
  NightlyAttack,
  RecordedEvent,
  WatchedTask,
};
