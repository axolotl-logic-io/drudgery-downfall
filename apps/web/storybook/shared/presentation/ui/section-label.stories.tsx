import { SectionLabel } from "@/shared/presentation/ui/section-label.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A small label that names a section, as a heading or as plain text.
const meta = preview.meta({
  title: "Shared UI/Section Label",
  component: SectionLabel,
  tags: ["autodocs"],
});

export const Levels = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <SectionLabel as="h2">Today</SectionLabel>
      <SectionLabel as="p">This week</SectionLabel>
      <SectionLabel>Later</SectionLabel>
    </div>
  ),
});
