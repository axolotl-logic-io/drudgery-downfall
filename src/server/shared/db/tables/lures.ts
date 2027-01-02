import { integer, snakeCase, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { users } from "./users.ts";

// One row for each lure that someone owns. It unlocks the monster for good. A
// price of 0 marks a lure for a monster that they had fought before lures
// existed. The database doesn't check monster, so an older build can run beside
// a newer one.
const lures = snakeCase.table(
  "lures",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monster: text().$type<MonsterId>().notNull(),
    price: integer().notNull(),
    boughtAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [unique("lures_owner_id_monster_unique").on(table.ownerId, table.monster)],
);

export { lures };
