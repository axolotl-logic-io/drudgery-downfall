// How many dates a tally shows and how far back a day total can be changed.
// src/copy/features/tallies/tallies.ts says "seven" in recentDays and in the
// out-of-range problem.
const TALLY_DAYS = 7;

// The most digits that an amount or a day's total has before and after its
// decimal point. The tally_days.total column takes its size from them, so a
// change needs a migration.
const AMOUNT_WHOLE_DIGITS = 12;
const AMOUNT_DECIMAL_PLACES = 6;

export { AMOUNT_DECIMAL_PLACES, AMOUNT_WHOLE_DIGITS, TALLY_DAYS };
