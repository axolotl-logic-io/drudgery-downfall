import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { SEVEN_DAY_TALLY } from "#storybook/shared/tallies.ts";
import { t } from "#tests/shared/site-text.ts";
import { TallyAmountForm } from "@/components/features/tallies/tally-amount-form.tsx";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/constants/features/tallies/tallies.ts";

const TOO_MANY_DIGITS = 13;
const TOO_LARGE_AMOUNT = "1".repeat(TOO_MANY_DIGITS);
const INCREMENT_LABEL = t("tallies.incrementBy", {
  tally: SEVEN_DAY_TALLY.text,
});
const EDIT_LABEL = t("tallies.todayTotal", { tally: SEVEN_DAY_TALLY.text });
const ADD: string = t("tallies.add");
const SAVE: string = t("tallies.save");
const INVALID_AMOUNT_MESSAGE: string = t("tallies.problems.invalid-amount", {
  whole: AMOUNT_WHOLE_DIGITS,
  decimals: AMOUNT_DECIMAL_PLACES,
});
const SEVEN_DAY_INITIAL: string = "600";

const meta = preview.meta({
  component: TallyAmountForm,
  args: {
    label: INCREMENT_LABEL,
    submit: ADD,
    disabled: false,
    onSave: fn(),
    onClose: fn(),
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

export const Busy = meta.story({
  args: {
    initial: SEVEN_DAY_INITIAL,
    disabled: true,
  },
});

export const InvalidAmount = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.type(canvas.getByRole("spinbutton"), TOO_LARGE_AMOUNT);
    await userEvent.click(canvas.getByRole("button", { name: ADD }));
    await canvas.findByText(INVALID_AMOUNT_MESSAGE);
  },
});
