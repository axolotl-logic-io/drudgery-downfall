import preview from "../../../../.storybook/preview.tsx";
import { Panel } from "./panel.tsx";
import { Heading } from "./typography.tsx";

const meta = preview.meta({
  title: "Shared UI/Panel",
  component: Panel,
  tags: ["autodocs"],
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
  args: { emphasis: "feature" },
});

export const Section = meta.story({
  args: { as: "section" },
});
