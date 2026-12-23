import { fn } from "storybook/test";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: ConfirmDialog,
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

export const DangerWithoutBin = meta.story({
  args: {
    trigger: <Button tone="danger">Sign out everywhere</Button>,
    title: "Sign out everywhere?",
    description: "This signs you out of every browser.",
    confirmLabel: "Sign out everywhere",
    hasBin: false,
    tone: "danger",
  },
});
