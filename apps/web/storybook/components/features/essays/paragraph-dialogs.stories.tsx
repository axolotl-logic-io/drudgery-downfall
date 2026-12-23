import { fn } from "storybook/test";
import { ParagraphLeaveDialog } from "@/components/features/essays/paragraph-dialogs.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { shouldReturnFocus } from "../../../fixtures/callbacks.ts";

const meta = preview.meta({
  component: ParagraphLeaveDialog,
  tags: ["autodocs"],
  args: {
    busy: false,
    dismiss: fn(),
    restoreFocus: shouldReturnFocus,
    discard: fn(),
    saveAndLeave: fn(),
  },
});

export const Leave = meta.story({});
