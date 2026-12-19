import { fn } from "storybook/test";
import { Button } from "@/client/shared/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Button",
  component: Button,
  tags: ["autodocs"],
  args: { onClick: fn() },
});

export const Primary = meta.story({
  args: { children: "Save changes", variant: "primary" },
});

export const Secondary = meta.story({
  args: { children: "Save changes", variant: "secondary" },
});

export const Danger = meta.story({
  args: { children: "Delete grimoire", tone: "danger" },
});

export const Small = meta.story({
  args: { children: "Edit", size: "sm", variant: "secondary" },
});

export const Busy = meta.story({
  args: { busy: true, children: "Saving", variant: "primary" },
});

export const Pressed = meta.story({
  args: { children: "Pinned", pressed: true, variant: "secondary" },
});

export const Disabled = meta.story({
  args: { children: "Save changes", disabled: true },
});

export const Icon = meta.story({
  args: {
    "aria-label": "Close dialog",
    children: undefined,
    icon: "close",
    label: "Close dialog",
    variant: "icon",
  },
});
