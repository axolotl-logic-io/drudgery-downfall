import type { Passage } from "@/domain/features/passages/passage.ts";
import type {
  REFERENCE_FIELDS,
  REFERENCE_SUMMARY_FIELDS,
  ZOTERO_FIELDS,
} from "@/server/features/zotero/zotero-passage-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type ZoteroReferenceSummary = Row<typeof REFERENCE_SUMMARY_FIELDS>;

type ZoteroReference = Row<typeof REFERENCE_FIELDS>;

interface ZoteroPassage extends Row<typeof ZOTERO_FIELDS> {
  readonly passage: Passage;
  readonly references: readonly ZoteroReference[];
}

export type { ZoteroPassage, ZoteroReference, ZoteroReferenceSummary };
