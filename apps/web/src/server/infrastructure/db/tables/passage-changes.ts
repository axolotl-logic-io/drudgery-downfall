import { integer, jsonb, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import { passages } from "./passages.ts";

const passageChanges = pgTable(
  "list_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    inverse: jsonb("inverse"),
  },
  (table) => [
    unique("list_changes_version_key").on(table.listId, table.version),
  ],
);

export { passageChanges };
