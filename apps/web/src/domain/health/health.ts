import type {
  Experience,
  RecordedEventKind,
} from "@/domain/experience/experience.ts";
import type { Bestiary } from "@/domain/fights/bestiary.ts";
import type {
  Fight,
  FighterId,
  FightId,
  FightInProgress,
  FightOutcome,
  GrimoireRef,
} from "@/domain/fights/fight.ts";
import type { DamageKinds, Monster } from "@/domain/fights/monsters.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";

// One of the user's events since their health began. gainedAt is when it
// counts, recordedAt when they did it. A check-off of a recurring task
// carries the cadence it had at the time. timeZone is the quest owner's,
// whose midnights end its periods.
interface RecordedEvent {
  readonly id: string;
  readonly event: RecordedEventKind;
  readonly taskKey: string;
  readonly checkOffQuestId?: GrimoireId | undefined;
  readonly source?: string;
  readonly questId?: GrimoireId | undefined;
  readonly cadence: Cadence | undefined;
  readonly gainedAt: Date;
  readonly recordedAt: Date;
  readonly timeZone: string;
  readonly quest: GrimoireRef | undefined;
}

// A task in a quest open to the user, in one of the quest's task lists.
// Only recurring tasks have a cadence and can cost health. watchedFrom marks when health began or the user
// joined the quest. done describes the current period for recurring tasks.
// checkOffs holds when each check-off counts.
interface WatchedTask {
  readonly key: string;
  readonly quest: GrimoireRef;
  readonly list: PassageId;
  readonly text: string;
  readonly cadence: Cadence | undefined;
  readonly recurringSince: Date | undefined;
  readonly createdAt: Date;
  readonly timeZone: string;
  readonly watchedFrom: Date;
  readonly done: boolean;
  readonly active?: boolean;
  readonly checkOffs: readonly Date[];
  readonly movedCheckOffDays?: readonly string[] | undefined;
}

interface EssayWords {
  readonly essay: PassageId;
  readonly quest: GrimoireRef;
  readonly at: Date;
  readonly words: number;
  readonly active: boolean;
}

interface FightEssay {
  readonly quest: GrimoireRef;
  readonly active: boolean;
}

interface ActivityFacts {
  readonly now: Date;
  readonly since: Date;
  readonly timeZone: string;
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing?: readonly ReceivedHealing[];
  readonly tasks: readonly WatchedTask[];
  readonly words?: readonly EssayWords[];
  readonly essays?: readonly FightEssay[];
  readonly fights: readonly Fight[];
}

interface ReceivedHealing {
  readonly recordedAt: Date;
  readonly checkOffQuestId: GrimoireId | undefined;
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
    | { readonly kind: "missing"; readonly fightId: FightId }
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

// A recurring task at stake tonight and the task list that holds it.
interface AtStakeTask {
  readonly text: string;
  readonly list: PassageId;
}

// The damage one quest's recurring tasks will do at the coming midnight
// unless someone checks them off first.
interface MissedStake {
  readonly kind: "missing";
  readonly fightId: FightId;
  readonly monster: Monster;
  readonly quest: GrimoireRef;
  readonly tasks: readonly AtStakeTask[];
  readonly health: number;
}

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
  readonly bestiary: Bestiary;
  readonly fight: FightInProgress | undefined;
  // The reader's latest fight once it has ended for them.
  readonly fightResult: FightResult | undefined;
  readonly badlandsFightWork: DamageKinds;
  readonly health: number;
  readonly entries: readonly ActivityEntry[];
  readonly atStake: readonly AtStake[];
}

interface ReplayedResult {
  readonly outcome: FightOutcome;
  readonly endedAt: Date;
}

interface ActivityReplay {
  readonly defeats: ReadonlyMap<FighterId, Date>;
  readonly activity: Activity;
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
  FightEssay,
  FightResult,
  Hit,
  MissedStake,
  NightlyAttack,
  ReceivedHealing,
  RecordedEvent,
  ReplayedResult,
  WatchedTask,
};
