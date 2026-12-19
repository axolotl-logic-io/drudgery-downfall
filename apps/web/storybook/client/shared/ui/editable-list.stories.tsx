import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { MenuAction } from "@/client/shared/ui/actions-menu.tsx";
import { EditableListRow } from "@/client/shared/ui/editable-list.tsx";
import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { EDITOR, SPLIT } from "../../../fixtures/editable-list.ts";

const meta = preview.meta({
  title: "Shared UI/Editable List Row",
  component: EditableListRow,
  tags: ["autodocs"],
  args: {
    id: "spell-1",
    text: "Tighten the opening argument in section two",
    edit: { editor: EDITOR, label: "Edit task", show: fn(), split: SPLIT },
    actions: {
      label: "Actions for this task",
      heading: "Tighten the opening argument",
      move: { label: "Move task", show: fn() },
      children: (
        <MenuAction icon="trash" onSelect={fn()} tone="danger">
          Remove task
        </MenuAction>
      ),
    },
    check: {
      checked: false,
      label: "Check off Tighten the opening argument",
      toggle: fn(async () => undefined),
    },
    disabled: false,
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <ul>
        <Story />
      </ul>
    ),
  ],
});

export const Task = meta.story({});

export const CheckedOff = meta.story({
  args: {
    check: {
      checked: true,
      label: "Uncheck Tighten the opening argument",
      toggle: fn(async () => undefined),
    },
  },
});

export const SearchMatch = meta.story({
  args: { match: "argument" },
});

export const WithDetail = meta.story({
  args: {
    detail: "Every weekday",
    badge: <span className="text-muted text-xs">#4</span>,
  },
});

export const Dated = meta.story({
  args: {
    check: undefined,
    text: "Submit the chapter draft",
    date: {
      leaf: (
        <DateLeaf words={{ month: "Dec", dayOfMonth: "24", past: false }} />
      ),
      past: false,
      today: false,
      fresh: false,
    },
  },
});

export const Card = meta.story({
  args: { layout: "cards" },
});

export const Busy = meta.story({
  args: { disabled: true },
});
