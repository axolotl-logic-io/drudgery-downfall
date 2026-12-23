import { createRef } from "react";
import { exportBlocks } from "@/components/features/essays/export-formats.ts";
import { ExportPreview } from "@/components/features/essays/export-preview.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ESSAY } from "../../../fixtures/essay-export.ts";

// An essay as each export format sets it.
const meta = preview.meta({
  component: ExportPreview,
  tags: ["autodocs"],
  args: {
    blocks: exportBlocks(POPULATED_ESSAY, true),
    previewRef: createRef<HTMLDivElement>(),
  },
});

export const Rich = meta.story({ args: { format: "rich" } });

export const Plain = meta.story({ args: { format: "plain" } });

export const Markdown = meta.story({ args: { format: "markdown" } });

export const Word = meta.story({ args: { format: "word" } });

export const WithoutHeadings = meta.story({
  args: { format: "rich", blocks: exportBlocks(POPULATED_ESSAY, false) },
});
