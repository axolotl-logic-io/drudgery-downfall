import { expect, fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { SplitDialog } from "@/components/features/passages/split-dialog.tsx";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

const PARTS = ["Draft the abstract", "Book the reading room"] as const;

const meta = preview.meta({
  component: SplitDialog,
  args: {
    text: "Draft the abstract and book the reading room",
    kind: "task",
    finalFocus: () => true,
    onClosed: fn(),
    onSplit: fn(async () => true),
  },
});

export const Open = meta.story({});

export const SaveFails = meta.story({
  args: {
    onSplit: (_texts: readonly string[], refuse: Refuse): Promise<boolean> => {
      refuse(PASSAGES_COPY.changeFailed);
      return Promise.resolve(false);
    },
  },
  play: async ({ userEvent }: PlayContext): Promise<void> => {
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
      PASSAGES_COPY.changeFailed,
    );
  },
});
