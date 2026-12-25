import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ParagraphLeaveDialog } from "@/components/features/essays/paragraph-dialogs.tsx";

const meta = preview.meta({
  component: ParagraphLeaveDialog,
  args: {
    busy: false,
    onClose: fn(),
    finalFocus: (): boolean => true,
    onDiscard: fn(),
    onSaveAndLeave: fn(),
  },
});

export const Leave = meta.story({});
