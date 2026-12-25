import preview from "#.storybook/preview.tsx";
import { KeyWarning } from "@/components/features/zotero/key-warning.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// What a notification says after the user disconnects Zotero, when Zotero
// didn't confirm that it revoked the key.
const meta = preview.meta({
  component: KeyWarning,
  args: { children: ZOTERO_COPY.setup.keyKept },
});

export const KeyKept = meta.story({});
