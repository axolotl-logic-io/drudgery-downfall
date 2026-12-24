import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { SplitDialog } from "@/components/features/passages/split-dialog.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import preview from "../../../../.storybook/preview.tsx";

const PARTS = ["Draft the abstract", "Book the reading room"] as const;

const meta = preview.meta({
  component: SplitDialog,
  args: {
    text: "Draft the abstract and book the reading room",
    open: true,
    onOpenChange: () => undefined,
    finalFocus: () => true,
    onSplit: fn(async () => true),
  },
});

export const Open = meta.story({});

export const SaveFails = meta.story({
  args: {
    onSplit: (): Promise<boolean> => Promise.resolve(false),
  },
  play: async ({
    userEvent,
  }: Pick<StoryContext, "userEvent">): Promise<void> => {
    const [first, second] = PARTS;
    await userEvent.type(
      await screen.findByRole("textbox", { name: PASSAGES_COPY.split.part(1) }),
      first,
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: PASSAGES_COPY.split.part(2) }),
      second,
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: PASSAGES_COPY.split.submit(PARTS.length),
      }),
    );
    await expect(await screen.findByRole("alert")).toHaveTextContent(
      PASSAGES_COPY.split.failed,
    );
  },
});
