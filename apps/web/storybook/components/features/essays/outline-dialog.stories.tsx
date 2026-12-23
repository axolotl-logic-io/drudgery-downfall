import { fn } from "storybook/test";
import { OutlineDialog } from "@/components/features/essays/outline-dialog.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  CURRENT_ID,
  NODES,
  SUBSECTION_NODE,
} from "../../../fixtures/essays.ts";

const meta = preview.meta({
  component: OutlineDialog,
  args: {
    mode: { kind: "section", after: CURRENT_ID },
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
  args: { problem: ESSAY_COPY.cycle },
});
