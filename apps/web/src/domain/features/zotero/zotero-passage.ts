// What the Zotero List passage pages show of a passage and its references:
// the passage, and each reference with its checkmark and Burial. The browser
// imports this module, so it imports nothing server-only.

import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Unavailable } from "@/domain/features/zotero/zotero.ts";
import type {
  REFERENCE_FIELDS,
  REFERENCE_SUMMARY_FIELDS,
  ZOTERO_FIELDS,
} from "@/server/features/zotero/zotero-passage-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// The ordered reference entry as Overview shows it.
type ZoteroReferenceSummary = Row<typeof REFERENCE_SUMMARY_FIELDS>;

// One reference of a Zotero List passage, as the passage's page shows it.
interface ZoteroReference extends Omit<Row<typeof REFERENCE_FIELDS>, "href"> {
  // The item's page on zotero.org, if Zotero gave one.
  readonly href: string | undefined;
}

// A Zotero List passage, as everyone in its grimoire sees it.
interface ZoteroPassage extends Omit<Row<typeof ZOTERO_FIELDS>, "unavailable"> {
  readonly passage: Passage;
  readonly unavailable: Unavailable | undefined;
  readonly references: readonly ZoteroReference[];
}

export type { ZoteroPassage, ZoteroReference, ZoteroReferenceSummary };
