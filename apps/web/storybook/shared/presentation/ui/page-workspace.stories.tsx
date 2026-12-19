import {
  PageWorkspace,
  WorkspaceContent,
} from "@/shared/presentation/ui/page-workspace.tsx";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Page Workspace",
  component: PageWorkspace,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    children: (
      <WorkspaceContent>
        <Panel>
          <Heading>Tasks</Heading>
          <p>Tighten the opening argument in section two.</p>
        </Panel>
        <Panel>
          <Heading>Notes</Heading>
          <p>Ask the archivist about the 1890 accession ledger.</p>
        </Panel>
      </WorkspaceContent>
    ),
  },
});

export const NoInset = meta.story({});

export const QuestInset = meta.story({
  args: { inset: "quest" },
});

export const QuestInsetWithoutBottom = meta.story({
  args: { as: "article", inset: "quest-without-bottom" },
});
