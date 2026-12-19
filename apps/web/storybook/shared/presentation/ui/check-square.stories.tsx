import { CheckSquare } from "@/shared/presentation/ui/check-square.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../../../.storybook/preview.tsx";

const MARKS = [
  "checked",
  "unchecked",
  "pending",
  "unadded",
  "untracked",
] as const;

const meta = preview.meta({
  title: "Shared UI/Check Square",
  component: CheckSquare,
  tags: ["autodocs"],
  args: { mark: "unchecked" },
});

export const Unchecked = meta.story({});

export const Checked = meta.story({
  args: { mark: "checked", children: <Icon name="check" /> },
});

export const EveryMark = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {MARKS.map((mark) => (
        <li className="flex items-center gap-3" key={mark}>
          <CheckSquare mark={mark} />
          <CheckSquare compact={true} mark={mark} />
          <span>{mark}</span>
        </li>
      ))}
    </ul>
  ),
});
