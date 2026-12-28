import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, NODES } from "#storybook/shared/essays.ts";
import { outlineSummary } from "@/shared/features/essays/outline.ts";
import { EssayPassageSection } from "@/web/features/essays/essay-passage-section.tsx";

const meta = preview.meta({
  component: EssayPassageSection,
  args: {
    passage: {
      id: ADDRESS.essayId,
      name: "Herbariums and Local Knowledge",
      type: "essay",
    },
    href: "/",
    essay: outlineSummary(NODES),
    onPin: fn(),
  },
});

export const Default = meta.story({});

export const EmptyEssay = meta.story({
  args: { essay: outlineSummary([]) },
});
