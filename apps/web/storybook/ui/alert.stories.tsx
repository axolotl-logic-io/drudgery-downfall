import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Alert",
  component: Alert,
  tags: ["autodocs"],
  args: { children: "The grimoire could not be saved. Try again." },
});

export const Boxed = meta.story({});

export const Inline = meta.story({
  args: { variant: "inline" },
});

export const LongMessage = meta.story({
  args: {
    children:
      "The grimoire could not be saved because the connection timed out while syncing your latest edits. Wait a moment and try again.",
  },
});
