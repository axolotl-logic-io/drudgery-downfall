import { createRef, type JSX } from "react";
import { fn } from "storybook/test";
import { EssayDock } from "@/client/features/essays/essay-dock.tsx";
import {
  OutlineDock,
  OutlineTotals,
} from "@/client/features/essays/outline-controls.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import type { NodeId, OutlineNode } from "@/shared/domain/essays/outline.ts";
import preview from "../../../.storybook/preview.tsx";
import { ADDRESS, CURRENT_ID, NODES } from "../../fixtures/essays.ts";

const SECTION_REF = createRef<HTMLButtonElement>();
const addSection = fn();

function dock(
  nodes: readonly OutlineNode[],
  after: NodeId | undefined,
): JSX.Element {
  return (
    <OutlineDock
      address={ADDRESS}
      nodes={nodes}
      after={after}
      sectionRef={SECTION_REF}
      busy={false}
      addSection={addSection}
    />
  );
}

const meta = preview.meta({
  title: "Features/Essays/Outline Controls",
  component: OutlineTotals,
  tags: ["autodocs"],
  args: { words: 412, paragraphs: 5, wordGoal: 600 },
});

export const Totals = meta.story({});

export const TotalsWithoutGoal = meta.story({ args: { wordGoal: null } });

export const TotalsPastGoal = meta.story({ args: { words: 742 } });

export const Dock = meta.story({
  render: () => dock(NODES, CURRENT_ID),
});

export const DockForEmptyOutline = meta.story({
  render: () => dock([], undefined),
});

export const ParagraphDock = meta.story({
  render: () => (
    <EssayDock label="Paragraph actions" paragraph={true}>
      <Button size="sm" variant="secondary" icon="sidebar">
        Context
      </Button>
      <Button size="sm" variant="primary">
        Save
      </Button>
    </EssayDock>
  ),
});
