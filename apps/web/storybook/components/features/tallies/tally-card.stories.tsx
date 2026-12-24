import { fn } from "storybook/test";
import {
  CompactTally,
  TallyCard,
} from "@/components/features/tallies/tally-card.tsx";
import type { TallyChanges } from "@/domain/features/tallies/tally.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_TODAY,
} from "../../../shared/tallies.ts";

const CHANGES: TallyChanges = {
  increment: fn(),
  setToday: fn(),
};

// A tally's counter card, with its last seven days, its total, and the
// controls that change today's total.
const meta = preview.meta({
  component: TallyCard,
  args: {
    today: TALLY_TODAY,
    busy: false,
    changes: CHANGES,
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

// A tally's compact form in a list row: today's total, and a button that adds one.
export const CompactSevenDays = meta.story({
  render: () => (
    <CompactTally
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={CHANGES}
      busy={false}
    />
  ),
});

export const CompactFractionalAndNegative = meta.story({
  render: () => (
    <CompactTally
      tally={FRACTIONAL_TALLY}
      today={TALLY_TODAY}
      changes={CHANGES}
      busy={false}
    />
  ),
});

export const CompactFreshTally = meta.story({
  render: () => (
    <CompactTally
      tally={FRESH_TALLY}
      today={TALLY_TODAY}
      changes={CHANGES}
      busy={false}
    />
  ),
});

export const CompactBusy = meta.story({
  render: () => (
    <CompactTally
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={CHANGES}
      busy={true}
    />
  ),
});
