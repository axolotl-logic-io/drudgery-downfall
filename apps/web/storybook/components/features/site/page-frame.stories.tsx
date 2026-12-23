import { Panel } from "@/components/base/panel.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { PageFrame } from "@/components/features/site/page-frame.tsx";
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
