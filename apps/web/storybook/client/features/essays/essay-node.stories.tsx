import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { EssayNode } from "@/client/features/essays/essay-node.tsx";
import { ReorderableList } from "@/client/shared/ui/placement.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { acceptMove } from "../../../fixtures/callbacks.ts";
import {
  ADDRESS,
  INTRO_NODE,
  NEXT_NODE,
  SECTION_ID,
  SECTION_NODE,
  SUBSECTION_NODE,
} from "../../../fixtures/essays.ts";

const meta = preview.meta({
  title: "Features/Essays/Essay Node",
  component: EssayNode,
  tags: ["autodocs"],
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <ReorderableList
        className="flex flex-col"
        label="Outline"
        onMove={acceptMove}
      >
        <Story />
      </ReorderableList>
    ),
  ],
  args: {
    row: { node: SECTION_NODE, depth: 0, count: 2 },
    preview: undefined,
    address: ADDRESS,
    folded: false,
    marked: false,
    busy: false,
    up: undefined,
    down: { parentId: null },
    toggle: fn(),
    move: fn(),
    open: fn(),
    remove: fn(),
  },
});

export const Section = meta.story({});

export const FoldedSection = meta.story({ args: { folded: true } });

export const Subsection = meta.story({
  args: {
    row: { node: SUBSECTION_NODE, depth: 1, count: 0 },
    up: { parentId: SECTION_ID },
  },
});

export const Paragraph = meta.story({
  args: {
    row: { node: NEXT_NODE, depth: 1, count: 11 },
    up: { parentId: SECTION_ID },
    down: undefined,
  },
});

export const MarkedParagraph = meta.story({
  args: {
    row: { node: INTRO_NODE, depth: 0, count: 12 },
    marked: true,
  },
});

export const Busy = meta.story({ args: { busy: true } });
