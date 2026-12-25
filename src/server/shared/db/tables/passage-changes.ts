import { integer, jsonb, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "#src/domain/features/passages/passage.ts";
import { passages } from "./passages.ts";

// inverse has no type, because another build can have stored it in another
// shape.
const passageChanges = pgTable(
  "passage_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    passageId: uuid("passage_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    inverse: jsonb("inverse"),
  },
  (table) => [
    unique("passage_changes_passage_id_version_unique").on(
      table.passageId,
      table.version,
    ),
  ],
);

export { passageChanges };
