import { integer, jsonb, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "#src/domain/features/passages/passage.ts";
import { passages } from "./passages.ts";

// The changes to a passage that can be undone. inverse is null once it has been
// used. It has no type, because during a release another build can have
// stored it, in another shape: an undo checks it first
// (src/server/features/passages/passage-undo.ts).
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
