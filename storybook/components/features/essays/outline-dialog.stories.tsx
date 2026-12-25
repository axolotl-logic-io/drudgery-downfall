import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  CURRENT_ID,
  NODES,
  SUBSECTION_NODE,
} from "#storybook/shared/essays.ts";
import { OutlineDialog } from "@/components/features/essays/outline-dialog.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

const meta = preview.meta({
  component: OutlineDialog,
  args: {
    mode: {
      kind: "section",
      place: { kind: "after", id: CURRENT_ID },
    },
    nodes: NODES,
    busy: false,
    problem: undefined,
    onClose: fn(),
    onSave: fn(),
    finalFocus: () => true,
  },
});

export const AddSection = meta.story({});

export const Rename = meta.story({
  args: { mode: { kind: "rename", node: SUBSECTION_NODE } },
});

export const Move = meta.story({
  args: { mode: { kind: "move", node: SUBSECTION_NODE } },
});

export const WithProblem = meta.story({
  args: {
    mode: { kind: "move", node: SUBSECTION_NODE },
    problem: ESSAY_COPY.cycle,
  },
});
