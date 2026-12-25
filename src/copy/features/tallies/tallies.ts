import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/constants/features/tallies/tallies.ts";

// The counter cards of a tally passage in a grimoire.
const TALLIES_COPY = {
  todayAmount: (amount: string): string => `${amount} today`,
  incrementOne: (name: string): string => `Increment ${name}`,
  today: "Today",
  total: "Total",
  // A tally's last seven days, for screen readers.
  recentDays: "Last seven days",
  day: (weekday: string, date: string, total: string): string =>
    `${weekday} ${date}: ${total}`,
  increment: "Increment",
  incrementBy: (tally: string): string => `Amount to add to ${tally}`,
  add: "Add",
  editToday: "Edit today",
  editTodayOf: (tally: string): string => `Edit today for ${tally}`,
  todayTotal: (tally: string): string => `Today’s total for ${tally}`,
  save: "Save",
  cancel: "Cancel",
  saved: "Count saved.",
  saveFailed: "The count couldn’t be saved. Try again.",
  problems: {
    "invalid-amount": `Enter a number with at most ${AMOUNT_WHOLE_DIGITS} digits before the decimal point and ${AMOUNT_DECIMAL_PLACES} after it.`,
    missing: "This tally is no longer available.",
    "out-of-range": "Only the last seven days can be changed.",
    "too-large": "That would make the day’s total too large.",
  },
} as const;

export { TALLIES_COPY };
