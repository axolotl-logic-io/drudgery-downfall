import preview from "#.storybook/preview.tsx";
import { GRIMOIRE, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";

const meta = preview.meta({
  component: ZoteroPassagePage,
  args: {
    grimoireId: GRIMOIRE,
    owner: true,
  },
});

export const SyncedWithBuried = meta.story({
  args: {
    zotero: POPULATED_ZOTERO,
  },
});

export const SyncFailed = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      lastSyncProblem: "zotero-unavailable",
    },
  },
});

export const EmptyCollection = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      references: [],
    },
  },
});
