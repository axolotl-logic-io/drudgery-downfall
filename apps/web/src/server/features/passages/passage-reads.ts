import type { SQLWrapper } from "drizzle-orm";
import { z } from "zod";
import {
  PASSAGE_ID,
  PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

// A list in Postgres's JSON, and the columns that a query reads for it.
const PASSAGE_ROW = z.object({
  id: PASSAGE_ID,
  name: z.string(),
  type: PASSAGE_KIND,
  position: z.number(),
  version: z.number(),
});
const PASSAGE_ROW_COLUMNS: Readonly<Record<string, SQLWrapper>> = {
  id: passages.id,
  name: passages.name,
  type: passages.type,
  position: passages.position,
  version: passages.version,
};

// The list that pages show, from its stored row.
function toPassage(row: typeof passages.$inferSelect): Passage {
  return {
    name: row.name,
    type: row.type,
    id: row.id,
    position: row.position,
    version: row.version,
  };
}

export { PASSAGE_ROW, PASSAGE_ROW_COLUMNS, toPassage };
