// What the Zotero List passage pages show of a list and its references:
// the list, and each reference with its checkmark and Burial. The browser
// imports this module, so it imports nothing server-only.

import type { Passage } from "@/domain/features/passages/passage.ts";
import type {
  SyncResult,
  Unavailable,
  WorksCitedEntry,
  ZoteroReferenceId,
} from "@/domain/features/zotero/zotero.ts";

// The ordered reference entry as Overview shows it.
interface ZoteroReferenceSummary {
  readonly id: ZoteroReferenceId;
  readonly entry: WorksCitedEntry;
  readonly buried: boolean;
}

// One reference of a Zotero List passage, as its Scroll page shows it.
interface ZoteroReference extends ZoteroReferenceSummary {
  // The item's page on zotero.org, if Zotero gave one.
  readonly href: string | undefined;
  readonly checked: boolean;
}

// A Zotero List passage, as everyone in its quest sees it.
interface ZoteroPassage {
  readonly list: Passage;
  readonly collectionName: string;
  // Whether its references show checkmarks.
  readonly checkable: boolean;
  // The end of the last successful sync.
  readonly syncedAt: Date;
  readonly unavailable: Unavailable | undefined;
  readonly lastSync: SyncResult;
  readonly references: readonly ZoteroReference[];
}

export type { ZoteroPassage, ZoteroReference, ZoteroReferenceSummary };
