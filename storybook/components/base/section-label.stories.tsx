import preview from "#.storybook/preview.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";

const meta = preview.meta({
  component: SectionLabel,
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
