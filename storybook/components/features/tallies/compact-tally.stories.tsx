import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_TODAY,
} from "#storybook/shared/tallies.ts";
import { CompactTally } from "@/components/features/tallies/tally-card.tsx";

// A tally's compact form in a list row: today's total, and a button that adds one.
const meta = preview.meta({
  component: CompactTally,
  args: {
    today: TALLY_TODAY,
    busy: false,
    changes: { increment: fn(), setToday: fn() },
  },
});

export const SevenDays = meta.story({
  args: { tally: SEVEN_DAY_TALLY },
});

export const FractionalAndNegative = meta.story({
  args: { tally: FRACTIONAL_TALLY },
});

export const FreshTally = meta.story({
  args: { tally: FRESH_TALLY },
});

export const Busy = meta.story({
  args: { tally: SEVEN_DAY_TALLY, busy: true },
});
