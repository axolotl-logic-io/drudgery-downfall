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
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

// The database checks that a fight belongs to one user or one grimoire, but not
// which monster it is: reads skip a monster they don't know, so one can leave
// the bestiary without breaking old fights.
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
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "cascade" }),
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
      sql`(${table.userId} is null) <> (${table.grimoireId} is null)`,
    ),
    index("fights_user_id_started_at_idx").on(table.userId, table.startedAt),
    index("fights_grimoire_id_started_at_idx").on(
      table.grimoireId,
      table.startedAt,
    ),
    uniqueIndex("fights_one_open_home_idx")
      .on(table.userId)
      .where(sql`${table.closedAt} is null and ${table.grimoireId} is null`),
    uniqueIndex("fights_one_open_grimoire_idx")
      .on(table.grimoireId)
      .where(
        sql`${table.closedAt} is null and ${table.grimoireId} is not null`,
      ),
  ],
);

export { fightRecords };
