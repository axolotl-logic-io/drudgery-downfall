import type { ComponentProps } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { GRIMOIRES } from "#storybook/shared/quick-add.ts";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";

// The option's name goes on to say what kind of passage it is.
const WORD_COUNTS_OPTION = /^Word Counts/u;

const LIFE_ID = "55555555-5555-4555-8555-555555555501";
const FIELD_GUIDE_ID = "55555555-5555-4555-8555-555555555502";
const TEXT = "Renew library card";

type RunArgs = Parameters<ComponentProps<typeof QuickAddForm>["run"]>;

const save = fn((...[, { savedStatus, report }]: RunArgs): Promise<boolean> => {
  report?.({ status: savedStatus });
  return Promise.resolve(true);
});

const refuse = fn((...[, { formProblem }]: RunArgs): Promise<boolean> => {
  formProblem?.(QUICK_ADD_COPY.passageUnavailable);
  return Promise.resolve(false);
});

async function add({ canvas, userEvent }: PlayContext): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: QUICK_ADD_COPY.textLabel }),
    TEXT,
  );
  await userEvent.click(
    canvas.getByRole("button", { name: QUICK_ADD_COPY.save }),
  );
}

// Quick Add's form: the text to add, and the passage to add it to.
const meta = preview.meta({
  component: QuickAddForm,
  args: {
    grimoires: GRIMOIRES,
    grimoireId: LIFE_ID,
    run: save,
    busy: false,
  },
});

export const TaskPassage = meta.story({});

// A tally has no check-off, so the form leaves that choice out.
export const TallyPassage = meta.story({
  args: { grimoireId: FIELD_GUIDE_ID },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("combobox", { name: QUICK_ADD_COPY.passageLabel }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: WORD_COUNTS_OPTION }),
    );
    await waitFor(() =>
      expect(
        canvas.queryByRole("checkbox", {
          name: QUICK_ADD_COPY.checkedOffLabel,
        }),
      ).not.toBeInTheDocument(),
    );
  },
});

export const Saved = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await add(context);
    await context.canvas.findByText("Added to Tasks in Life.");
  },
});

export const Refused = meta.story({
  args: { run: refuse },
  play: async (context: PlayContext): Promise<void> => {
    await add(context);
    await context.canvas.findByRole("alert");
  },
});
