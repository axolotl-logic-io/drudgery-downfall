import {
  PASSAGE_ID,
  PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { passages } from "@/server/shared/db/tables/passages.ts";

// The list that pages show, from its stored row.
function toPassage(row: typeof passages.$inferSelect): Passage {
  return {
    name: row.name,
    type: PASSAGE_KIND.parse(row.type),
    id: PASSAGE_ID.parse(row.id),
    position: row.position,
    version: row.version,
  };
}

export { toPassage };
