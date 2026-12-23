import { z } from "zod";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import {
  type WorksCitedEntry,
  ZOTERO_REFERENCE_ID,
  type ZoteroReferenceId,
} from "@/domain/features/zotero/zotero.ts";

const LINE_BREAK = /[\r\n\u2028\u2029]/u;
const CITATION_TEXT_MAX = 80;
const CITATION_TEXT = z
  .string()
  .trim()
  .min(1)
  .refine(
    (text) =>
      !LINE_BREAK.test(text) && Array.from(text).length <= CITATION_TEXT_MAX,
  );

const CITATION_CHANGE = z.object({
  id: z.guid().toLowerCase(),
  referenceId: ZOTERO_REFERENCE_ID.optional(),
  ownText: CITATION_TEXT.nullable(),
});
type CitationChange = z.infer<typeof CITATION_CHANGE>;

interface CitationText {
  readonly id: string;
  readonly text: string;
}

interface Citation extends CitationText {
  readonly referenceId: ZoteroReferenceId | null;
  readonly href: string | null;
  readonly entry: WorksCitedEntry;
  readonly defaultText: string;
  readonly ownText: string | null;
}

interface CitationReference {
  readonly id: ZoteroReferenceId;
  readonly work: string;
  readonly entry: WorksCitedEntry;
  readonly defaultText: string | null;
  readonly href: string | null;
  readonly buried: boolean;
}

interface CitationCollection {
  readonly id: PassageId;
  readonly name: string;
  readonly references: readonly CitationReference[];
}

export type {
  Citation,
  CitationChange,
  CitationCollection,
  CitationReference,
  CitationText,
};
export { CITATION_CHANGE, CITATION_TEXT };
