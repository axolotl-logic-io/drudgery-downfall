import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { SEVEN_DAY_TALLY, TALLY_TODAY } from "#storybook/shared/tallies.ts";
import { CompactTally } from "@/components/features/tallies/tally-card.tsx";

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

export const Busy = meta.story({
  args: { tally: SEVEN_DAY_TALLY, busy: true },
});
