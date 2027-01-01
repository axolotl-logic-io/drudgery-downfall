import type { Citation } from "@/domain/features/essays/citation.ts";
import { WORKS_CITED_ENTRY } from "@/domain/features/essays/works-cited.ts";
import type { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { citationText } from "@/shared/features/essays/paragraph.ts";

type StoredCitation = Readonly<typeof essayCitations.$inferSelect>;

function toCitation(row: StoredCitation): Citation {
  return {
    id: row.id,
    text: citationText(row),
    defaultText: row.defaultText,
    ownText: row.ownText,
    entry: WORKS_CITED_ENTRY.parse(row.worksCited),
  };
}

export type { StoredCitation };
export { toCitation };
