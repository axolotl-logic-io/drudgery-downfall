// The app says grimoire, passage and task. Only the database keeps the older
// names: quests, lists and list_items, with their columns, constraints and
// indexes. The stored inverse of a change keeps its older keys too
// (src/server/features/passages/passage-inverse.ts).
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { GRIMOIRE_STATUSES } from "../../../../constants/features/grimoires/grimoires.ts";
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { isOneOf } from "../one-of.ts";
import { users } from "./users.ts";

// A grimoire belongs to its owner and is open to them and its accepted members
// (quest_members, src/server/shared/db/owner-scope.ts).
// The database checks status. Only the code limits the length of name and
// starting_context, and keeps name to one line
// (src/domain/features/grimoires/grimoire-name.ts and
// grimoire-starting-context.ts).
const grimoires = pgTable(
  "quests",
  {
    id: uuid("id").$type<GrimoireId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startingContext: text("starting_context"),
    status: text("status", { enum: GRIMOIRE_STATUSES })
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    nextTaskNumber: integer("next_task_number").notNull().default(1),
  },
  (table) => [
    index("quests_user_id_idx").on(table.userId),
    check("quests_status_valid", isOneOf(table.status, GRIMOIRE_STATUSES)),
  ],
);

export { grimoires };
