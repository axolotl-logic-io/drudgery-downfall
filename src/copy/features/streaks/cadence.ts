import type { Cadence } from "@/domain/features/streaks/streaks.ts";

interface CadenceWords {
  readonly adverb: string;
  readonly label: string;
  readonly one: string;
  readonly many: string;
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

const CADENCE_COPY = {
  words: (cadence: Cadence): CadenceWords => WORDS[cadence],
  repeat: (cadence: Cadence): string => `Repeat ${WORDS[cadence].adverb}`,
  repeats: (cadence: Cadence): string => `Repeats ${WORDS[cadence].adverb}`,
  choice: (cadence: Cadence | undefined): string => {
    if (cadence === undefined) {
      return "One-off";
    }
    return WORDS[cadence].label;
  },
  menu: (choice: string): string => `Repeat: ${choice}`,
  weekOf: (monday: string): string => `week of ${monday}`,
} as const;

export { CADENCE_COPY };
