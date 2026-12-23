import { Panel } from "@/components/base/panel.tsx";
import { Heading } from "@/components/base/typography.tsx";
import preview from "../../../.storybook/preview.tsx";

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

export const Section = meta.story({
  args: { as: "section" },
});
