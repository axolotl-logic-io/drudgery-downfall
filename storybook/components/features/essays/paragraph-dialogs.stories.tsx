import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { shouldReturnFocus } from "#storybook/shared/callbacks.ts";
import { ParagraphLeaveDialog } from "@/components/features/essays/paragraph-dialogs.tsx";

const meta = preview.meta({
  component: ParagraphLeaveDialog,
  args: {
    busy: false,
    onClose: fn(),
    finalFocus: shouldReturnFocus,
    onDiscard: fn(),
    onSaveAndLeave: fn(),
  },
});

export const Leave = meta.story({});
