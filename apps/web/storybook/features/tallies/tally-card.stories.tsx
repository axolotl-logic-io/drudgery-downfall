import { fn } from "storybook/test";
import { TallyCard } from "@/client/features/tallies/tally-card.tsx";
import preview from "../../../.storybook/preview.tsx";
import {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_TODAY,
} from "../../fixtures/tallies.ts";

// A tally's counter card, with its last seven days, its total, and the
// controls that change today's total.
const meta = preview.meta({
  title: "Features/Tallies/Tally Card",
  component: TallyCard,
  tags: ["autodocs"],
  args: {
    today: TALLY_TODAY,
    busy: false,
    changes: {
      increment: fn(),
      setToday: fn(),
    },
  },
});

export const SevenDayHistory = meta.story({
  args: { tally: SEVEN_DAY_TALLY },
});

export const FractionalAndNegative = meta.story({
  args: { tally: FRACTIONAL_TALLY },
});

export const FreshTally = meta.story({
  args: { tally: FRESH_TALLY },
});
