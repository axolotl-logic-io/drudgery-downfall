import preview from "#.storybook/preview.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";

const meta = preview.meta({
  component: SectionHead,
  args: { id: "daily", title: "Daily", detail: "3 tasks" },
});

export const Default = meta.story({});

export const TitleOnly = meta.story({ args: { detail: undefined } });
