import preview from "#.storybook/preview.tsx";
import { CITATION } from "#storybook/shared/essays.ts";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";

// A reference's works cited entry, with what its row shows under it.
const meta = preview.meta({
  component: ReferenceEntry,
  args: { entry: CITATION.entry },
});

export const Entry = meta.story({});
