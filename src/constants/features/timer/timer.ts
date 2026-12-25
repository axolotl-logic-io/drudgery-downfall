import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";

const EMPTY_TIMER: CurrentTimer = { revision: 0, history: [] };

const STRETCH = 3;
const SHORT_BREAK = 5;
const QUARTER_HOUR = 15;
const POMODORO = 25;
const HALF_HOUR = 30;
const THREE_QUARTER_HOUR = 45;
const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const TWO_HOURS = 120;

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

const LONGEST_MINUTES = 2_147_483_647;

const TIMER_PATH = "/timer";

const DEFAULT_DURATIONS: TimerDurations = {
  workMinutes: DEFAULT_WORK_MINUTES,
  breakMinutes: DEFAULT_BREAK_MINUTES,
};

const TIMER_MODE_PARAM = "mode";

export {
  DEFAULT_DURATIONS,
  EMPTY_TIMER,
  LONGEST_MINUTES,
  MENU_MINUTES,
  TIMER_MODE_PARAM,
  TIMER_PATH,
};
