import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, NODES } from "#storybook/shared/essays.ts";
import { EssayPassageSection } from "@/components/features/essays/essay-passage-section.tsx";
import { outlineSummary } from "@/util/features/essays/outline.ts";

const meta = preview.meta({
  component: EssayPassageSection,
  args: {
    passage: {
      id: ADDRESS.essayId,
      name: "Herbariums and Local Knowledge",
      type: "essay",
      position: 0,
      version: 1,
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
