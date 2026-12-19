import { SplitDialog } from "@/client/shared/ui/split-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { EDITOR, SPLIT } from "../../../fixtures/editable-list.ts";

const meta = preview.meta({
  title: "Shared UI/Split Dialog",
  component: SplitDialog,
  tags: ["autodocs"],
  args: {
    text: "Draft the abstract and book the reading room",
    editor: EDITOR,
    split: SPLIT,
    open: true,
    onOpenChange: () => undefined,
    onCloseAutoFocus: () => true,
  },
});

export const Open = meta.story({});

export const SaveFails = meta.story({
  args: {
    split: {
      ...SPLIT,
      onSplit: (): Promise<boolean> => Promise.resolve(false),
    },
  },
});
