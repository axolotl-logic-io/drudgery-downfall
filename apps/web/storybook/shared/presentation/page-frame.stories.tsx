import { PageFrame } from "@/shared/presentation/page-frame.tsx";
import { SectionRule } from "@/shared/presentation/section-rule.tsx";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Page Frame",
  component: PageFrame,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    children: (
      <>
        <Heading as="h1" size="page">
          Library
        </Heading>
        <Panel>
          <p>Thesis</p>
        </Panel>
        <SectionRule />
        <Panel>
          <p>Garden</p>
        </Panel>
      </>
    ),
  },
});

export const Default = meta.story({});

export const UnderHeader = meta.story({
  args: { underHeader: true },
});

export const Rule = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <p>Tasks</p>
      <SectionRule />
      <p>Notes</p>
    </div>
  ),
});
