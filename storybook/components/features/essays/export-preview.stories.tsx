import { createRef } from "react";
import preview from "#.storybook/preview.tsx";
import { POPULATED_ESSAY } from "#storybook/shared/essay-export.ts";
import { t } from "#tests/shared/site-text.ts";
import { exportBlocks } from "@/components/features/essays/export-formats.ts";
import { ExportPreview } from "@/components/features/essays/export-preview.tsx";

const meta = preview.meta({
  component: ExportPreview,
  args: {
    blocks: exportBlocks(t, POPULATED_ESSAY, true),
    previewRef: createRef<HTMLDivElement>(),
  },
});

export const Rich = meta.story({ args: { format: "rich" } });

export const Plain = meta.story({ args: { format: "plain" } });

export const Markdown = meta.story({ args: { format: "markdown" } });

export const Word = meta.story({ args: { format: "word" } });

export const WithoutHeadings = meta.story({
  args: { format: "rich", blocks: exportBlocks(t, POPULATED_ESSAY, false) },
});
