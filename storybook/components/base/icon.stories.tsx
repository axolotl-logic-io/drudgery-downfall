import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { Icon } from "@/web/base/icon.tsx";

type IconName = ComponentProps<typeof Icon>["name"];

const ICON_NAMES: { readonly [Name in IconName]: Name } = {
  alert: "alert",
  grip: "grip",
  chart: "chart",
  check: "check",
  filter: "filter",
  "move-task": "move-task",
  "chevron-up": "chevron-up",
  "chevron-down": "chevron-down",
  "chevron-right": "chevron-right",
  "chevron-left": "chevron-left",
  close: "close",
  sidebar: "sidebar",
  menu: "menu",
  more: "more",
  sparkle: "sparkle",
  heart: "heart",
  hourglass: "hourglass",
  plus: "plus",
  link: "link",
  screen: "screen",
  "list-habit": "list-habit",
  "list-task": "list-task",
  "list-tally": "list-tally",
  section: "section",
  "list-essay": "list-essay",
  "list-zotero-collection": "list-zotero-collection",
  pin: "pin",
  pinned: "pinned",
  search: "search",
  people: "people",
  trash: "trash",
  swords: "swords",
  "arrow-down": "arrow-down",
  "arrow-right": "arrow-right",
  "arrow-up": "arrow-up",
  goal: "goal",
  lock: "lock",
  minus: "minus",
  bury: "bury",
  unbury: "unbury",
  pencil: "pencil",
  repeat: "repeat",
  "chess-knight": "chess-knight",
  scale: "scale",
  settings: "settings",
  snooze: "snooze",
  unsnooze: "unsnooze",
  split: "split",
  coins: "coins",
  crown: "crown",
  eye: "eye",
  scroll: "scroll",
  "invite-person": "invite-person",
};

const meta = preview.meta({
  component: Icon,
  args: { name: "goal" },
});

export const Panel = meta.story({
  args: { size: "panel" },
});

export const Every = meta.story({
  render: () => (
    <ul className="flex flex-wrap gap-3">
      {Object.values(ICON_NAMES).map((name) => (
        <li className="flex w-36 items-center gap-2" key={name}>
          <Icon name={name} />
          <span className="text-sm">{name}</span>
        </li>
      ))}
    </ul>
  ),
});

export const Tones = meta.story({
  render: () => (
    <div className="flex gap-3">
      <Icon name="heart" tone="health" />
      <Icon name="sparkle" tone="experience" />
      <Icon name="pin" tone="primary" />
      <Icon name="hourglass" tone="muted" />
      <Icon name="goal" tone="line" />
    </div>
  ),
});
