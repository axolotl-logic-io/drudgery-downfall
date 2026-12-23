import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
} from "@/domain/features/zotero/zotero-passage.ts";

function reference(
  author: string,
  title: string,
  more: Partial<ZoteroReference> = {},
): ZoteroReference {
  return {
    id: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
    entry: [
      { text: `${author}. `, italic: false },
      { text: title, italic: true },
      { text: ". Example Press, 2020.", italic: false },
    ],
    href: `https://www.zotero.org/reader/items/${title.length}`,
    checked: false,
    buried: false,
    ...more,
  };
}

// A Zotero List passage named Reading, imported from a collection of the same
// name. more says what differs, its references above all.
function zoteroPassage(more: Partial<ZoteroPassage> = {}): ZoteroPassage {
  return {
    list: {
      id: PASSAGE_ID.parse(crypto.randomUUID()),
      name: "Reading",
      type: "zotero-collection",
      position: 2,
      version: 1,
    },
    collectionName: "Reading",
    checkable: true,
    syncedAt: new Date("2026-11-20T09:00:00Z"),
    unavailable: undefined,
    lastSync: { kind: "synced", at: "2026-11-20T09:00:00Z" },
    references: [],
    ...more,
  };
}

export { reference, zoteroPassage };
