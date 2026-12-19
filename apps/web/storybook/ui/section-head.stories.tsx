import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";
import { SectionLabel } from "@/shared/presentation/ui/section-label.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Section Head",
  component: SectionHead,
  tags: ["autodocs"],
  args: { id: "coming-up", title: "Coming up", detail: "3 dates" },
});

export const Default = meta.story({});

export const Labels = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <SectionLabel as="h2">Today</SectionLabel>
      <SectionLabel as="p">This week</SectionLabel>
      <SectionLabel>Later</SectionLabel>
    </div>
  ),
});
