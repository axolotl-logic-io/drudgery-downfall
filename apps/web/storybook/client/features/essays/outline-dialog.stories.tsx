import { fn } from "storybook/test";
import { OutlineDialog } from "@/client/features/essays/outline-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  CURRENT_ID,
  NODES,
  SUBSECTION_NODE,
} from "../../../fixtures/essays.ts";

const meta = preview.meta({
  title: "Features/Essays/Outline Dialog",
  component: OutlineDialog,
  tags: ["autodocs"],
  args: {
    mode: { kind: "section", after: CURRENT_ID },
    nodes: NODES,
    busy: false,
    problem: "",
    close: fn(),
    submit: fn(),
    restoreFocus: () => true,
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
  args: { problem: "A section can't move inside itself." },
});
