import type { TimerDurations } from "@/domain/features/timer/schedule.ts";

const SKIRMISH_OUTCOMES = ["slaying", "defeated", "idle", "fled"] as const;

const SKIRMISH_CODE_LENGTH = 6;
// Leaves out the letters and digits that look alike.
const SKIRMISH_CODE_CHARACTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const NICKNAME_MAX = 24;

const SHORTEST_SKIRMISH_WORK_MINUTES = 15;
const LONGEST_SKIRMISH_MINUTES = 120;
const SKIRMISH_DURATIONS: TimerDurations = { workMinutes: 25, breakMinutes: 5 };

/** A live fight ends after this many rounds in a row without damage. */
const IDLE_ROUNDS = 2;

export {
  IDLE_ROUNDS,
  LONGEST_SKIRMISH_MINUTES,
  NICKNAME_MAX,
  SHORTEST_SKIRMISH_WORK_MINUTES,
  SKIRMISH_CODE_CHARACTERS,
  SKIRMISH_CODE_LENGTH,
  SKIRMISH_DURATIONS,
  SKIRMISH_OUTCOMES,
};
