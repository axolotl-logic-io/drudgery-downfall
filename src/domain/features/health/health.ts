import type {
  Experience,
  RecordedEventKind,
} from "@/domain/features/experience/experience.ts";
import type { FeedbackTotals } from "@/domain/features/experience/feedback-totals.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type {
  Fight,
  FightId,
  FightInProgress,
  FightOutcome,
  GrimoireRef,
} from "@/domain/features/fights/fight.ts";
import type {
  DamageKinds,
  Monster,
} from "@/domain/features/fights/monsters.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { WORD_FIELDS } from "@/server/features/health/word-fact-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// One of the user's events since their health began. gainedAt is when it
// counts, recordedAt when they did it. A check-off of a recurring task carries
// the cadence it had at the time. timeZone is the grimoire owner's, whose
// midnights end its periods. open is whether the grimoire it was earned in is
// still open to the user.
interface RecordedEvent {
  readonly id: string;
  readonly event: RecordedEventKind;
  readonly taskKey: string;
  readonly source: string;
  readonly cadence: Cadence | undefined;
  readonly gainedAt: Date;
  readonly recordedAt: Date;
  readonly timeZone: string;
  readonly open: boolean;
}

// A task in a grimoire open to the user, in one of its task passages. Only
// recurring tasks have a cadence and can cost health. watchedFrom marks when
// health began, or when the user joined the grimoire or the task moved, if
// later. done describes the current period for recurring tasks. active is
// whether its grimoire is. checkOffDays holds the day each check-off counts
// for.
interface WatchedTask {
  readonly key: string;
  readonly grimoire: GrimoireRef;
  readonly passage: PassageId;
  readonly text: string;
  readonly cadence: Cadence | undefined;
  readonly recurringSince: Date | undefined;
  readonly createdAt: Date;
  readonly timeZone: string;
  readonly watchedFrom: Date;
  readonly done: boolean;
  readonly active: boolean;
  readonly checkOffDays: readonly LocalDate[];
}

// One save of an essay and the words it gained.
type EssayWords = Row<typeof WORD_FIELDS>;

// receivedHealing holds when others' shared check-offs healed the user, and
// activeEssays how many essays are in the active grimoires open to them.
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

// What an entry did: health and experience it gave, or took when negative.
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

// A recurring task at stake tonight and the task passage that holds it.
interface AtStakeTask {
  readonly text: string;
  readonly passage: PassageId;
}

// The damage one grimoire's recurring tasks will do at the coming midnight
// unless someone checks them off first.
interface MissedStake {
  readonly kind: "missing";
  readonly fightId: FightId;
  readonly monster: Monster;
  readonly grimoire: GrimoireRef;
  readonly tasks: readonly AtStakeTask[];
  readonly health: number;
}

// The health a night's missed periods took.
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

type AtStake = MissedStake | NightlyAttack;

interface FightResult {
  readonly fightId: FightId;
  readonly monster: Monster;
  readonly outcome: FightOutcome;
  readonly experience: number;
  readonly health: number;
}

interface Activity {
  readonly experience: Experience;
  readonly bestiary: readonly BestiaryRow[];
  readonly fight: FightInProgress | undefined;
  // The reader's latest fight once it has ended for them.
  readonly fightResult: FightResult | undefined;
  readonly badlandsFightWork: DamageKinds;
  readonly health: number;
  readonly feedback: FeedbackTotals;
  readonly atStake: readonly AtStake[];
}

interface ReplayedResult {
  readonly outcome: FightOutcome;
  readonly endedAt: Date;
}

// The activity shown, every entry it came from, and how each fight ended.
interface ActivityReplay {
  readonly activity: Activity;
  readonly entries: readonly ActivityEntry[];
  readonly results: ReadonlyMap<FightId, ReplayedResult>;
}

export type {
  Activity,
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  AtStake,
  AtStakeTask,
  EssayWords,
  FightResult,
  Hit,
  MissedDamage,
  MissedStake,
  NightlyAttack,
  RecordedEvent,
  ReplayedResult,
  WatchedTask,
};
