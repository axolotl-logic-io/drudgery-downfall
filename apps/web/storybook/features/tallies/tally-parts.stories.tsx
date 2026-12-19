import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { TallyAmountForm } from "@/client/features/tallies/tally-amount-form.tsx";
import { TallyPreview } from "@/client/features/tallies/tally-card.tsx";
import type { TallyChanges } from "@/shared/domain/tallies/tally.ts";
import { TALLIES_COPY } from "@/shared/presentation/copy/tallies.ts";
import preview from "../../../.storybook/preview.tsx";
import {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_TODAY,
} from "../../fixtures/tallies.ts";

// One digit more than a tally amount can hold before its point.
const TOO_MANY_DIGITS = 13;
const TOO_LARGE_AMOUNT = "1".repeat(TOO_MANY_DIGITS);
const INCREMENT_LABEL = TALLIES_COPY.incrementBy(SEVEN_DAY_TALLY.text);
const EDIT_LABEL = TALLIES_COPY.todayTotal(SEVEN_DAY_TALLY.text);
const ADD: string = TALLIES_COPY.add;
const SAVE: string = TALLIES_COPY.save;
const INCREMENT_ONE: string = TALLIES_COPY.incrementOne(SEVEN_DAY_TALLY.text);
const INVALID_AMOUNT_MESSAGE: string = TALLIES_COPY.problems["invalid-amount"];
const SEVEN_DAY_INITIAL: string = "600";

const onSave = fn();
const onClose = fn();
const onIncrement = fn();
const onSetToday = fn();
const PREVIEW_CHANGES: TallyChanges = {
  increment: onIncrement,
  setToday: onSetToday,
};

// A tally's amount form, which adds to a tally's total or sets its total for
// today. Escape or Cancel closes it. A refused save leaves it open with the
// amount.
const meta = preview.meta({
  title: "Features/Tallies/Tally Parts",
  component: TallyAmountForm,
  tags: ["autodocs"],
  args: {
    label: INCREMENT_LABEL,
    submit: ADD,
    disabled: false,
    onSave,
    onClose,
  },
});

export const Increment = meta.story({});

export const EditToday = meta.story({
  args: {
    label: EDIT_LABEL,
    submit: SAVE,
    initial: SEVEN_DAY_INITIAL,
  },
});

export const FractionalAmount = meta.story({
  args: {
    label: EDIT_LABEL,
    submit: SAVE,
    initial: "-0.5",
  },
});

export const Busy = meta.story({
  args: {
    initial: SEVEN_DAY_INITIAL,
    disabled: true,
  },
});

export const InvalidAmount = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.type(canvas.getByRole("spinbutton"), TOO_LARGE_AMOUNT);
    await userEvent.click(canvas.getByRole("button", { name: ADD }));
    await canvas.findByText(INVALID_AMOUNT_MESSAGE);
    await expect(onSave).not.toHaveBeenCalled();
  },
});

export const EscapeCloses = meta.story({
  play: async ({
    userEvent,
  }: Pick<StoryContext, "userEvent">): Promise<void> => {
    await userEvent.keyboard("{Escape}");
    await expect(onClose).toHaveBeenCalled();
  },
});

// A tally's preview in a list row: today's total, and a button that adds one.
export const PreviewSevenDays = meta.story({
  render: () => (
    <TallyPreview
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={PREVIEW_CHANGES}
      busy={false}
    />
  ),
});

export const PreviewFractionalAndNegative = meta.story({
  render: () => (
    <TallyPreview
      tally={FRACTIONAL_TALLY}
      today={TALLY_TODAY}
      changes={PREVIEW_CHANGES}
      busy={false}
    />
  ),
});

export const PreviewFreshTally = meta.story({
  render: () => (
    <TallyPreview
      tally={FRESH_TALLY}
      today={TALLY_TODAY}
      changes={PREVIEW_CHANGES}
      busy={false}
    />
  ),
});

export const PreviewBusy = meta.story({
  render: () => (
    <TallyPreview
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={PREVIEW_CHANGES}
      busy={true}
    />
  ),
});

export const PreviewIncrementOne = meta.story({
  render: () => (
    <TallyPreview
      tally={SEVEN_DAY_TALLY}
      today={TALLY_TODAY}
      changes={PREVIEW_CHANGES}
      busy={false}
    />
  ),
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: INCREMENT_ONE }));
    await expect(onIncrement).toHaveBeenCalled();
  },
});
