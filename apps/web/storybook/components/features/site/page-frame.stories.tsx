import { PageFrame } from "@/components/features/site/page-frame.tsx";
import { Panel } from "@/components/ui/panel.tsx";
import { SectionRule } from "@/components/ui/section-rule.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: PageFrame,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    children: (
      <>
        <Heading as="h1" size="page">
          Grimoires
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
