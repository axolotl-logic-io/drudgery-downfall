import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import preview from "../../../../.storybook/preview.tsx";
import { GRIMOIRES } from "../../../fixtures/quick-add.ts";

// The option's name goes on to say what kind of passage it is.
const WORD_COUNTS_OPTION = /^Word Counts/u;

const LIFE_ID = "55555555-5555-4555-8555-555555555501";
const FIELD_GUIDE_ID = "55555555-5555-4555-8555-555555555502";
const TEXT = "Renew library card";

type Result = GrimoireActionResult<SavedPassageChange>;

function save(): Promise<Result> {
  return Promise.resolve({ kind: "saved" });
}

function refuse(): Promise<Result> {
  return Promise.resolve({
    kind: "problem",
    text: QUICK_ADD_COPY.passageUnavailable,
  });
}

async function add({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> {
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
  tags: ["autodocs"],
  args: {
    quests: GRIMOIRES,
    questId: LIFE_ID,
    saveAction: fn(save),
  },
});

export const TaskPassage = meta.story({});

// A tally has no check-off, so the form leaves that choice out.
export const TallyPassage = meta.story({
  args: { questId: FIELD_GUIDE_ID },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    const checkedOff = canvas.getByRole("checkbox");
    await userEvent.click(
      canvas.getByRole("combobox", { name: QUICK_ADD_COPY.passageLabel }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: WORD_COUNTS_OPTION }),
    );
    await expect(checkedOff).not.toBeInTheDocument();
  },
});

export const Saved = meta.story({
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await add(context);
    await expect(
      await context.canvas.findByText(
        QUICK_ADD_COPY.savedToPassage("Life", "Tasks"),
      ),
    ).toBeVisible();
  },
});

export const Refused = meta.story({
  args: { saveAction: fn(refuse) },
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await add(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      QUICK_ADD_COPY.passageUnavailable,
    );
    await expect(
      context.canvas.getByRole("textbox", { name: QUICK_ADD_COPY.textLabel }),
    ).toHaveValue(TEXT);
  },
});
