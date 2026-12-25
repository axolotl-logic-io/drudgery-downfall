import { passages } from "@/server/shared/db/tables/passages.ts";

const PASSAGE_FIELDS = {
  id: passages.id,
  name: passages.name,
  type: passages.type,
} as const;

export { PASSAGE_FIELDS };
