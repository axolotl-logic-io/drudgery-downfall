import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";

const EMPTY_TIMER: CurrentTimer = { revision: 0, history: [] };

// The menus' lengths, in minutes, named where the name says more.
const STRETCH = 3;
const SHORT_BREAK = 5;
const QUARTER_HOUR = 15;
const POMODORO = 25;
const HALF_HOUR = 30;
const THREE_QUARTER_HOUR = 45;
const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const TWO_HOURS = 120;

// The preset lengths each setup menu offers, shortest first.
const MENU_MINUTES: Readonly<Record<"work" | "break", readonly number[]>> = {
  work: [
    DEFAULT_BREAK_MINUTES,
    QUARTER_HOUR,
    POMODORO,
    HALF_HOUR,
    THREE_QUARTER_HOUR,
    DEFAULT_WORK_MINUTES,
    MINUTES_PER_HOUR,
    TWO_HOURS,
  ],
  break: [
    STRETCH,
    SHORT_BREAK,
    DEFAULT_BREAK_MINUTES,
    QUARTER_HOUR,
    POMODORO,
    HALF_HOUR,
    THREE_QUARTER_HOUR,
    DEFAULT_WORK_MINUTES,
    MINUTES_PER_HOUR,
    TWO_HOURS,
  ],
};

// The longest a period may be, in minutes: the largest 32-bit integer,
// some 4,000 years. Each length fits a 32-bit integer wherever it is kept,
// and a cycle of two such periods is far within a safe integer of
// milliseconds, so the phase arithmetic stays exact.
const LONGEST_MINUTES = 2_147_483_647;

// The global timer's start: the Unix epoch. Everyone who joins the global
// timer with the same durations follows the same schedule.
const GLOBAL_START_MS = 0;

// The path segments of a timer link: /timer/<work>/<break>/<start>.
const TIMER_PATH = "/timer";

const DEFAULT_DURATIONS: TimerDurations = {
  workMinutes: DEFAULT_WORK_MINUTES,
  breakMinutes: DEFAULT_BREAK_MINUTES,
};

// The query that chooses the view for a timer schedule.
const TIMER_MODE_PARAM = "mode";

export {
  DEFAULT_DURATIONS,
  EMPTY_TIMER,
  GLOBAL_START_MS,
  LONGEST_MINUTES,
  MENU_MINUTES,
  TIMER_MODE_PARAM,
  TIMER_PATH,
};
