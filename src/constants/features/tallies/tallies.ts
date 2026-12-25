// src/copy/features/tallies/tallies.ts says "seven".
const TALLY_DAYS = 7;

// The tally_days.total column uses these, so a change needs a migration.
const AMOUNT_WHOLE_DIGITS = 12;
const AMOUNT_DECIMAL_PLACES = 6;

export { AMOUNT_DECIMAL_PLACES, AMOUNT_WHOLE_DIGITS, TALLY_DAYS };
