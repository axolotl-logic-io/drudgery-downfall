// How often a recurring task repeats.
const CADENCES = ["daily", "weekly", "monthly"] as const;

// How many days of check-offs a history holds, and so the longest streak it
// can count: 400 days, 57 weeks or 13 months.
const HISTORY_DAYS = 400;

// How many periods Home's tables of streaks show, and so how far back they
// can change a task's mark.
// src/copy/features/home/home.ts says "seven" in widgets.recurring.shows and
// in markUnavailable.
const STREAK_TABLE_PERIODS = 7;

export { CADENCES, HISTORY_DAYS, STREAK_TABLE_PERIODS };
