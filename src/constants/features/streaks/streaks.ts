const CADENCES = ["daily", "weekly", "monthly"] as const;

const HISTORY_DAYS = 400;

// src/copy/features/home/home.ts says "seven".
const STREAK_TABLE_PERIODS = 7;

export { CADENCES, HISTORY_DAYS, STREAK_TABLE_PERIODS };
