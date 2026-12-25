import preview from "#.storybook/preview.tsx";
import { CITATION } from "#storybook/shared/essays.ts";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";

const meta = preview.meta({
  component: ReferenceEntry,
  args: { entry: CITATION.entry },
});

export const Entry = meta.story({});
