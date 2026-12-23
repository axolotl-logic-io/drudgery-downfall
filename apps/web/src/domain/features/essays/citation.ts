import { z } from "zod";
import { CITATION_TEXT_MAX } from "@/constants/features/essays/essays.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  type WorksCitedEntry,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";
import type {
  CITATION_REFERENCE_FIELDS,
  StoredCitation,
} from "@/server/features/essays/citation-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const CITATION_TEXT = z
  .string()
  .trim()
  .min(1)
  .refine(
    (text) => !LINE_BREAK.test(text) && isWithinLength(text, CITATION_TEXT_MAX),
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

interface Citation
  extends CitationText,
    Pick<StoredCitation, "referenceId" | "defaultText" | "ownText"> {
  readonly href: string | null;
  readonly entry: WorksCitedEntry;
}

type CitationReference = Row<typeof CITATION_REFERENCE_FIELDS>;

interface CitationCollection extends Pick<Passage, "id" | "name"> {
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
