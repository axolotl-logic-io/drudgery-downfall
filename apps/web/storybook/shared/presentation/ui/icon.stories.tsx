import type { ComponentProps } from "react";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../../../.storybook/preview.tsx";

type IconName = ComponentProps<typeof Icon>["name"];

const ICON_NAMES: readonly IconName[] = [
  "alert",
  "grip",
  "check",
  "filter",
  "move-item",
  "arrow-left",
  "chevron-up",
  "chevron-down",
  "chevron-right",
  "chevron-left",
  "close",
  "flag",
  "sidebar",
  "site-panel",
  "more",
  "sparkle",
  "heart",
  "hourglass",
  "plus",
  "link",
  "screen",
  "list-task",
  "blank-page",
  "list-plain",
  "list-quick-note",
  "list-tally",
  "list-date",
  "section",
  "list-schedule",
  "list-essay",
  "list-zotero-collection",
  "pin",
  "pinned",
  "search",
  "people",
  "trash",
  "sun",
  "swords",
  "compass",
  "arrow-right",
  "crosshair",
  "feather",
  "lock",
  "bury",
  "unbury",
  "checklist",
  "pencil",
  "repeat",
  "settings",
  "split",
];

const meta = preview.meta({
  title: "Shared UI/Icon",
  component: Icon,
  tags: ["autodocs"],
  args: { name: "compass" },
});

export const Default = meta.story({});

export const Panel = meta.story({
  args: { size: "panel" },
});

export const Every = meta.story({
  render: () => (
    <ul className="flex flex-wrap gap-3">
      {ICON_NAMES.map((name) => (
        <li className="flex w-36 items-center gap-2" key={name}>
          <Icon name={name} />
          <span className="text-sm">{name}</span>
        </li>
      ))}
    </ul>
  ),
});
