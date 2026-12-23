import { index, integer, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "../../../../domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

const grimoirePins = pgTable(
  "library_pins",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    grimoireId: uuid("quest_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    row: integer("row"),
    shownPassageIds: uuid("shown_list_ids").array().$type<PassageId[]>(),
  },
  (table) => [
    unique("library_pins_user_id_quest_id_unique").on(
      table.userId,
      table.grimoireId,
    ),
    index("library_pins_quest_id_idx").on(table.grimoireId),
  ],
);

export { grimoirePins };
