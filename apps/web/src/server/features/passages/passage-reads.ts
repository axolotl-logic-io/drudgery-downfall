import { passages } from "@/server/shared/db/tables/passages.ts";

// The fields of a passage that pages show.
const PASSAGE_FIELDS = {
  id: passages.id,
  name: passages.name,
  type: passages.type,
  position: passages.position,
  version: passages.version,
} as const;

export { PASSAGE_FIELDS };
