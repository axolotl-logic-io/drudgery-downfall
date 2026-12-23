import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Panel } from "@/components/base/panel.tsx";
import { Heading } from "@/components/base/typography.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: PageWorkspace,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    children: (
      <>
        <Panel>
          <Heading>Tasks</Heading>
          <p>Tighten the opening argument in section two.</p>
        </Panel>
        <Panel>
          <Heading>Notes</Heading>
          <p>Ask the archivist about the 1890 accession ledger.</p>
        </Panel>
      </>
    ),
  },
});

export const NoInset = meta.story({});

export const QuestInset = meta.story({
  args: { inset: "quest" },
});

export const QuestInsetAboveDock = meta.story({
  args: { as: "article", inset: "quest-above-dock" },
});
