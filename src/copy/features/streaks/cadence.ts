import type { Cadence } from "@/domain/features/streaks/streaks.ts";

interface CadenceWords {
  // The cadence on its own, as in "Repeats weekly".
  readonly adverb: string;
  readonly label: string;
  // The unit after a streak's number, for a streak of one and for any other.
  readonly one: string;
  readonly many: string;
  // Home's table of the recurring tasks with this cadence, for screen
  // readers, and when their periods start.
  readonly heading: string;
  readonly starts: string;
}

const WORDS: Readonly<Record<Cadence, CadenceWords>> = {
  daily: {
    adverb: "daily",
    label: "Daily",
    one: "day",
    many: "days",
    heading: "Daily tasks",
    starts: "Resets at midnight",
  },
  weekly: {
    adverb: "weekly",
    label: "Weekly",
    one: "week",
    many: "weeks",
    heading: "Weekly tasks",
    starts: "Resets Monday at midnight",
  },
  monthly: {
    adverb: "monthly",
    label: "Monthly",
    one: "month",
    many: "months",
    heading: "Monthly tasks",
    starts: "Resets the 1st of each month",
  },
};

// How often a recurring task repeats, and the day, week or month it
// repeats in, wherever a task's cadence or its streak is shown.
const CADENCE_COPY = {
  words: (cadence: Cadence): CadenceWords => WORDS[cadence],
  // The cadence picker's options and the recurring badge's name.
  repeat: (cadence: Cadence): string => `Repeat ${WORDS[cadence].adverb}`,
  repeats: (cadence: Cadence): string => `Repeats ${WORDS[cadence].adverb}`,
  choice: (cadence: Cadence | undefined): string => {
    if (cadence === undefined) {
      return "One-off";
    }
    return WORDS[cadence].label;
  },
  menu: (choice: string): string => `Repeat: ${choice}`,
  // A week by its Monday, for screen readers and labels.
  weekOf: (monday: string): string => `week of ${monday}`,
} as const;

export { CADENCE_COPY };
