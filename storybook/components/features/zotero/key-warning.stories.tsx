import preview from "#.storybook/preview.tsx";
import { KeyWarning } from "@/components/features/zotero/key-warning.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

const meta = preview.meta({
  component: KeyWarning,
  args: { children: ZOTERO_COPY.setup.keyKept },
});

export const KeyKept = meta.story({});
