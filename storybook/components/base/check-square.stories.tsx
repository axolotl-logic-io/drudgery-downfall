import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { CheckSquare } from "@/components/base/check-square.tsx";
import { Icon } from "@/components/base/icon.tsx";

type Mark = ComponentProps<typeof CheckSquare>["mark"];

const MARKS: { readonly [Name in Mark]: Name } = {
  checked: "checked",
  unchecked: "unchecked",
  pending: "pending",
  unadded: "unadded",
  untracked: "untracked",
};

const meta = preview.meta({
  component: CheckSquare,
  args: { mark: "unchecked" },
});

export const Unchecked = meta.story({});

export const Checked = meta.story({
  args: { mark: "checked", children: <Icon name="check" /> },
});

export const EveryMark = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {Object.values(MARKS).map((mark) => (
        <li className="flex items-center gap-3" key={mark}>
          <CheckSquare mark={mark} />
          <CheckSquare compact={true} mark={mark} />
          <span>{mark}</span>
        </li>
      ))}
    </ul>
  ),
});
