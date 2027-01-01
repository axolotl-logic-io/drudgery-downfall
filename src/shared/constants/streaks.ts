const CADENCES = ["daily", "weekly", "monthly"] as const;

const HISTORY_DAYS = 400;

/** The days that the Habits widget shows. A goal's history shows the earlier ones. */
const STREAK_TABLE_DAYS = 7;

export { CADENCES, HISTORY_DAYS, STREAK_TABLE_DAYS };
