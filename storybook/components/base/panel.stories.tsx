import preview from "#.storybook/preview.tsx";
import { Panel } from "@/client/base/panel.tsx";
import { Heading } from "@/client/base/typography.tsx";

const meta = preview.meta({
  component: Panel,
  args: {
    children: (
      <>
        <Heading>Garden grimoire</Heading>
        <p>Keep tasks, ideas, and notes together.</p>
      </>
    ),
  },
});

export const Default = meta.story({});

export const Feature = meta.story({
  args: { variant: "feature" },
});
