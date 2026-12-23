import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  POPULATED_ZOTERO,
  QUEST_ID,
  SYNCED_AT,
} from "../../../fixtures/zotero.ts";

const meta = preview.meta({
  component: ZoteroPassagePage,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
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
      lastSync: {
        kind: "failed",
        at: SYNCED_AT.toISOString(),
        problem: "zotero-unavailable",
      },
    },
  },
});

export const EmptyCollection = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      references: [],
      lastSync: {
        kind: "synced",
        at: SYNCED_AT.toISOString(),
      },
    },
  },
});
