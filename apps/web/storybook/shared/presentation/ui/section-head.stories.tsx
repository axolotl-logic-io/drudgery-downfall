import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Section Head",
  component: SectionHead,
  tags: ["autodocs"],
  args: { id: "coming-up", title: "Coming up", detail: "3 dates" },
});

export const Default = meta.story({});
