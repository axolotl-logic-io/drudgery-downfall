import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentType, JSX } from "react";
import { expect, fn } from "storybook/test";
import { SplitPart } from "@/components/features/passages/split-part.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { EDITOR, SPLIT } from "../../../fixtures/editable-list.ts";

const PART_KEY = 0;
const onPaste = fn();

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ol>
      <Story />
    </ol>
  );
}

// One of the new tasks a split makes.
const meta = preview.meta({
  component: SplitPart,
  tags: ["autodocs"],
  args: {
    part: { key: PART_KEY, text: "Draft the abstract" },
    number: 1,
    editor: EDITOR,
    copy: SPLIT.copy,
    removable: false,
    disabled: false,
    onChange: fn(),
    onPaste,
    onRemove: fn(),
  },
  decorators: [listFrame],
});

export const Filled = meta.story({});

export const Removable = meta.story({ args: { number: 3, removable: true } });

export const Refused = meta.story({
  args: {
    part: { key: PART_KEY, text: "", problem: "Enter the task." },
    removable: true,
  },
});

export const Disabled = meta.story({
  args: { removable: true, disabled: true },
});

export const SeveralLinesPasted = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.paste("Draft the abstract\n\nBook the reading room");
    await expect(onPaste).toHaveBeenCalledWith(PART_KEY, [
      "Draft the abstract",
      "Book the reading room",
    ]);
  },
});
