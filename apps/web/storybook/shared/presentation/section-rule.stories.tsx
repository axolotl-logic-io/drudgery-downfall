import { SectionRule } from "@/shared/presentation/section-rule.tsx";
import preview from "../../../.storybook/preview.tsx";

// The hairline that marks a break between a page's sections.
const meta = preview.meta({
  title: "Presentation/Section Rule",
  component: SectionRule,
  tags: ["autodocs"],
});

export const Default = meta.story({});

export const BetweenSections = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <p>Tasks are due on Friday.</p>
      <SectionRule />
      <p>Notes from the archive.</p>
    </div>
  ),
});
