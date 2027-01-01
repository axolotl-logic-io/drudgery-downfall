import { z } from "zod";
import type { WorksCitedEntry } from "@/domain/features/essays/works-cited.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";
import type { StoredCitation } from "@/server/features/essays/citation-reads.ts";
import { CITATION_TEXT_MAX } from "@/shared/constants/essays.ts";

const CITATION_TEXT = z
  .string()
  .trim()
  .min(1)
  .refine((text) => !LINE_BREAK.test(text) && isWithinLength(text, CITATION_TEXT_MAX));

const CITATION_CHANGE = z.object({
  id: z.guid().toLowerCase(),
  ownText: CITATION_TEXT.nullable(),
});
type CitationChange = z.infer<typeof CITATION_CHANGE>;

interface CitationText {
  readonly id: string;
  readonly text: string;
}

interface Citation extends CitationText, Pick<StoredCitation, "defaultText" | "ownText"> {
  readonly entry: WorksCitedEntry;
}

export type { Citation, CitationChange, CitationText };
export { CITATION_CHANGE, CITATION_TEXT };
