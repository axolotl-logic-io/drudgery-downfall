import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: SectionHead,
  tags: ["autodocs"],
  args: { id: "daily", title: "Daily", detail: "3 tasks" },
});

export const Default = meta.story({});

export const TitleOnly = meta.story({ args: { detail: undefined } });
