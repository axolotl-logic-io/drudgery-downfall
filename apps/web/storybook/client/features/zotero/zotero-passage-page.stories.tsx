import {
  ReconnectForm,
  ZoteroPassagePage,
} from "@/client/features/zotero/zotero-passage-page.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  POPULATED_ZOTERO,
  QUEST_ID,
  SYNCED_AT,
} from "../../../fixtures/zotero.ts";

const meta = preview.meta({
  title: "Features/Zotero/Zotero Passage Page",
  component: ZoteroPassagePage,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    quest: "Botanical Field Guide",
    back: `/grimoires/${QUEST_ID}`,
    owner: true,
  },
});

export const SyncedWithNotesAndBuried = meta.story({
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
        sent: 0,
        notesSent: 0,
        skipped: [],
        waiting: 2,
      },
    },
  },
});

export const EmptyCollection = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      pending: 0,
      references: [],
      lastSync: {
        kind: "synced",
        at: SYNCED_AT.toISOString(),
        sent: 0,
        notesSent: 0,
        skipped: [],
        waiting: 0,
      },
    },
  },
});

export const Reconnect = meta.story({
  render: () => (
    <ReconnectForm
      label="Connect Zotero"
      questId={QUEST_ID}
      section={POPULATED_ZOTERO.list.id}
      write={true}
    />
  ),
});
