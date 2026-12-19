import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { TallyAmountForm } from "@/client/features/tallies/tally-amount-form.tsx";
import { TALLIES_COPY } from "@/shared/presentation/copy/tallies.ts";
import preview from "../../../../.storybook/preview.tsx";
import { SEVEN_DAY_TALLY } from "../../../fixtures/tallies.ts";

// One digit more than a tally amount can hold before its point.
const TOO_MANY_DIGITS = 13;
const TOO_LARGE_AMOUNT = "1".repeat(TOO_MANY_DIGITS);
const INCREMENT_LABEL = TALLIES_COPY.incrementBy(SEVEN_DAY_TALLY.text);
const EDIT_LABEL = TALLIES_COPY.todayTotal(SEVEN_DAY_TALLY.text);
const ADD: string = TALLIES_COPY.add;
const SAVE: string = TALLIES_COPY.save;
const INVALID_AMOUNT_MESSAGE: string = TALLIES_COPY.problems["invalid-amount"];
const SEVEN_DAY_INITIAL: string = "600";

const onSave = fn();
const onClose = fn();

// A tally's amount form, which adds to a tally's total or sets its total for
// today. Escape or Cancel closes it. A refused save leaves it open with the
// amount.
const meta = preview.meta({
  title: "Features/Tallies/Tally Amount Form",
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
