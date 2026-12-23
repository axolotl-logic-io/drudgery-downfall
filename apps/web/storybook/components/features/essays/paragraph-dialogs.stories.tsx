import { fn } from "storybook/test";
import { ParagraphLeaveDialog } from "@/components/features/essays/paragraph-dialogs.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { shouldReturnFocus } from "../../../fixtures/callbacks.ts";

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
