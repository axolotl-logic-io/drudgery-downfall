import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { SplitPart } from "@/components/features/passages/split-part.tsx";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";

const PART_KEY = 0;

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ol>
      <Story />
    </ol>
  );
}

const meta = preview.meta({
  component: SplitPart,
  args: {
    words: "taskWords",
    part: { key: PART_KEY, text: "Draft the abstract" },
    number: 1,
    removable: false,
    disabled: false,
    onChange: fn(),
    onPaste: fn(),
    onRemove: fn(),
  },
  decorators: [listFrame],
});

export const Filled = meta.story({});

export const Removable = meta.story({ args: { number: 3, removable: true } });

export const Refused = meta.story({
  args: {
    part: {
      key: PART_KEY,
      text: "",
      problem: t("passages.invalidText", { max: TASK_LINE_MAX }),
    },
    removable: true,
  },
});

export const Disabled = meta.story({
  args: { removable: true, disabled: true },
});
