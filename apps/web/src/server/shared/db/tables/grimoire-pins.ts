import { index, integer, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "../../../../domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { quests } from "./grimoires.ts";
import { users } from "./users.ts";

const grimoirePins = pgTable(
  "library_pins",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questId: uuid("quest_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    row: integer("row"),
    shownPassageIds: uuid("shown_list_ids").array().$type<PassageId[]>(),
  },
  (table) => [
    unique("library_pins_user_quest_unique").on(table.userId, table.questId),
    index("library_pins_quest_id_idx").on(table.questId),
  ],
);

export { grimoirePins };
