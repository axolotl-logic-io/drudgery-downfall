import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { FightId } from "../../../../domain/features/fights/fight.ts";
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { quests } from "./grimoires.ts";
import { users } from "./users.ts";

const fightRecords = pgTable(
  "fights",
  {
    id: uuid("id").$type<FightId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    startedBy: uuid("started_by")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    questId: uuid("quest_id")
      .$type<GrimoireId>()
      .references(() => quests.id, { onDelete: "cascade" }),
    monster: text("monster").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    deadline: timestamp("deadline", { withTimezone: true }),
    fledAt: timestamp("fled_at", { withTimezone: true }),
    fledBy: uuid("fled_by")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: uuid("closed_by")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    check(
      "fights_one_scope",
      sql`(${table.userId} is null) <> (${table.questId} is null)`,
    ),
    index("fights_user_started_idx").on(table.userId, table.startedAt),
    index("fights_quest_started_idx").on(table.questId, table.startedAt),
    uniqueIndex("fights_one_open_home_idx")
      .on(table.userId)
      .where(sql`${table.closedAt} is null and ${table.questId} is null`),
    uniqueIndex("fights_one_open_quest_idx")
      .on(table.questId)
      .where(sql`${table.closedAt} is null and ${table.questId} is not null`),
  ],
);

export { fightRecords };
