import { fn } from "storybook/test";
import { SplitDialog } from "@/components/features/passages/split-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: SplitDialog,
  tags: ["autodocs"],
  args: {
    text: "Draft the abstract and book the reading room",
    open: true,
    onOpenChange: () => undefined,
    onCloseAutoFocus: () => true,
    onSplit: fn(async () => true),
  },
});

export const Open = meta.story({});

export const SaveFails = meta.story({
  args: {
    onSplit: (): Promise<boolean> => Promise.resolve(false),
  },
});
