import { fn } from "storybook/test";
import { Button } from "@/client/shared/ui/button.tsx";
import { ConfirmDialog } from "@/client/shared/ui/confirm-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Confirm Dialog",
  component: ConfirmDialog,
  tags: ["autodocs"],
  args: {
    trigger: <Button>Replace the outline</Button>,
    title: "Replace the outline?",
    description: "The new outline replaces the paragraphs you have now.",
    confirmLabel: "Replace",
    cancelLabel: "Cancel",
    onConfirm: fn(),
  },
});

export const Replace = meta.story({});

export const Danger = meta.story({
  args: {
    trigger: <Button tone="danger">Delete grimoire</Button>,
    title: "Delete Thesis?",
    description: "This deletes the grimoire and every passage in it.",
    confirmLabel: "Delete",
    tone: "danger",
  },
});
