import preview from "#.storybook/preview.tsx";
import { Panel } from "@/client/base/panel.tsx";
import { Heading } from "@/client/base/typography.tsx";
import { PageFrame } from "@/client/features/site/page-frame.tsx";

const meta = preview.meta({
  component: PageFrame,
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
