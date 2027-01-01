import type { Schedule } from "@/domain/features/schedules/schedule.ts";

// Every age is in days before today, so the sample is as recent as the account.

/** How often something was done from one age until the next phase. */
interface Phase {
  readonly from: number;
  /** The average number of times on each possible day. */
  readonly perDay: number;
}

type Phases = readonly [Phase, ...Phase[]];

/** Who did something in a shared goal. */
type SamplePerson = "owner" | "Mabel" | "Soos";

interface SampleHabit {
  readonly text: string;
  /** A habit without one is a habit that the goal started with. */
  readonly schedule?: Required<Schedule>;
  /** The hour of the day that it's usually done. */
  readonly hour: number;
  readonly phases: Phases;
  /** The people who take turns. */
  readonly people?: readonly [SamplePerson, ...SamplePerson[]];
  /** The times that it's done today, if today is a possible day. */
  readonly today?: number;
}

interface SampleTask {
  readonly text: string;
  readonly label?: string;
  readonly days: readonly number[];
  readonly added: number;
  /** It was done on its last possible day that is at least this old. */
  readonly done?: number;
}

interface SampleTally {
  readonly text: string;
  readonly days: readonly number[];
  readonly phases: Phases;
  /** The counts of one day after another, which then start again. */
  readonly amounts: readonly [string, ...string[]];
}

interface SampleSection {
  readonly name: string;
  readonly paragraphs: readonly string[];
}

interface SampleEssay {
  readonly name: string;
  readonly days: readonly number[];
  readonly wordGoal: number;
  /** The part of the possible days that were writing days. */
  readonly pace: number;
  readonly notes: readonly string[];
  readonly sections: readonly SampleSection[];
}

interface SampleReading {
  readonly collection: string;
  readonly days: readonly number[];
  readonly books: readonly {
    readonly author: string;
    readonly title: string;
    /** It was read on the last possible day that is at least this old. */
    readonly read?: number;
  }[];
}

interface SampleGoal {
  readonly name: string;
  readonly motivation: string;
  readonly started: number;
  /** An active goal has none. */
  readonly ended?: {
    readonly status: "postponed" | "completed" | "deleted";
    readonly age: number;
  };
  readonly isPinned?: boolean;
  /** Whether the goal shows its tallies, which aren't pinned at first. */
  readonly showsTallies?: boolean;
  /** Whether Mabel and Soos share it, and Wendy has an invitation. */
  readonly isShared?: boolean;
  readonly habits: readonly SampleHabit[];
  readonly tasks?: readonly SampleTask[];
  readonly tallies?: readonly SampleTally[];
  readonly essays?: readonly SampleEssay[];
  readonly reading?: SampleReading;
}

export type {
  Phases,
  SampleEssay,
  SampleGoal,
  SampleHabit,
  SamplePerson,
  SampleReading,
  SampleTally,
  SampleTask,
};
