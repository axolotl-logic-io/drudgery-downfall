import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import preview from "../../../../.storybook/preview.tsx";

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
