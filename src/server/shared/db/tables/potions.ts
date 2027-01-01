import { index, integer, snakeCase, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { skirmishes } from "./skirmishes.ts";
import { users } from "./users.ts";

// One row for each potion bought. It outlives its owner's account, so whoever
// it restored keeps their health. The database doesn't check kind.
const potions = snakeCase.table(
  "potions",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    kind: text().notNull(),
    price: integer().notNull(),
    boughtAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    usedOn: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    restored: integer().notNull().default(0),
    skirmishId: uuid()
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
  },
  (table) => [
    index("potions_owner_id_idx").on(table.ownerId),
    index("potions_used_on_idx").on(table.usedOn),
    index("potions_skirmish_id_idx").on(table.skirmishId),
  ],
);

export { potions };
