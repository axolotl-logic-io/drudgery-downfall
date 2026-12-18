// What the Zotero Collection list pages show of a list and its references:
// the list, each reference with its checkmark, Burial and notes, and the
// notes waiting for the next sync. The browser imports this module, so it
// imports nothing server-only.

import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type {
  SyncResult,
  Unavailable,
  WorksCitedEntry,
  ZoteroNoteId,
  ZoteroReferenceId,
} from "@/shared/domain/zotero/zotero.ts";

// A note on a reference, as the list's page shows it.
interface ZoteroReferenceNote {
  readonly id: ZoteroNoteId;
  // The note's text: what waits for the next sync, else what Zotero had.
  readonly text: string;
  // Whether the text waits for the next sync.
  readonly waiting: boolean;
  // Whether it may be edited here: a note with formatting is edited in
  // Zotero.
  readonly editable: boolean;
  // Who wrote it: the person who last wrote it here, else the quest's
  // owner, whose library it is in. Undefined when they have no name.
  readonly author: string | undefined;
}

// The ordered reference entry as Overview shows it.
interface ZoteroReferenceSummary {
  readonly id: ZoteroReferenceId;
  readonly entry: WorksCitedEntry;
  readonly buried: boolean;
}

// One reference of a Zotero Collection list, as its Scroll page shows it.
interface ZoteroReference extends ZoteroReferenceSummary {
  // The item's page on zotero.org, if Zotero gave one.
  readonly href: string | undefined;
  // The checkmark as the last sync read it; undefined before a sync read
  // the checkmark tag.
  readonly checked: boolean | undefined;
  // The checkmark the next sync sends, if any.
  readonly pending: boolean | undefined;
  // Its notes, oldest first.
  readonly notes: readonly ZoteroReferenceNote[];
}

// A Zotero Collection list, as everyone in its quest sees it.
interface ZoteroPassage {
  readonly list: Passage;
  readonly collectionName: string;
  // The checkmark tag, if the list is checkable.
  readonly checkmarkTag: string | undefined;
  // Whether its references show checkmarks that may be changed: the list
  // is checkable, a sync read its tag, and its collection is available.
  readonly markable: boolean;
  // Whether checkmarks show at all: as markable, but also while the
  // collection is unavailable.
  readonly checkmarksShown: boolean;
  // The end of the last successful sync.
  readonly syncedAt: Date;
  readonly unavailable: Unavailable | undefined;
  readonly lastSync: SyncResult;
  readonly references: readonly ZoteroReference[];
  // How many checkmark changes and notes wait for the next sync.
  readonly pending: number;
}

export type {
  ZoteroPassage,
  ZoteroReference,
  ZoteroReferenceNote,
  ZoteroReferenceSummary,
};
