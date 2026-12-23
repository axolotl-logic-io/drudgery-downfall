import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
  ZoteroReferenceNote,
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
    pending: undefined,
    buried: false,
    notes: [],
    ...more,
  };
}

function note(
  text: string,
  more: Partial<ZoteroReferenceNote> = {},
): ZoteroReferenceNote {
  return {
    id: ZOTERO_NOTE_ID.parse(crypto.randomUUID()),
    text,
    waiting: false,
    editable: true,
    author: undefined,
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
    checkmarkTag: "read",
    markable: true,
    checkmarksShown: true,
    syncedAt: new Date("2026-11-20T09:00:00Z"),
    unavailable: undefined,
    lastSync: {
      kind: "synced",
      at: "2026-11-20T09:00:00Z",
      sent: 0,
      notesSent: 0,
      skipped: [],
      waiting: 0,
    },
    references: [],
    pending: 0,
    ...more,
  };
}

export { note, reference, zoteroPassage };
