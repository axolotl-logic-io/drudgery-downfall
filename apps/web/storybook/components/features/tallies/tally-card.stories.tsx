import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import {
  CompactTally,
  TallyCard,
} from "@/components/features/tallies/tally-card.tsx";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { TallyChanges } from "@/domain/features/tallies/tally.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_TODAY,
} from "../../../fixtures/tallies.ts";

const INCREMENT_ONE: string = TALLIES_COPY.incrementOne(SEVEN_DAY_TALLY.text);
const onIncrement = fn();
const onSetToday = fn();
const CHANGES: TallyChanges = {
  increment: onIncrement,
  setToday: onSetToday,
};

// A tally's counter card, with its last seven days, its total, and the
// controls that change today's total.
const meta = preview.meta({
  component: TallyCard,
  tags: ["autodocs"],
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

export const CompactIncrementOne = meta.story({
  render: () => (
    <CompactTally
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={CHANGES}
      busy={false}
    />
  ),
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: INCREMENT_ONE }));
    await expect(onIncrement).toHaveBeenCalledWith("1", expect.any(Function));
  },
});
