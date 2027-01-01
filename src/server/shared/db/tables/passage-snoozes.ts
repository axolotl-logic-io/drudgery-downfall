import { date, index, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { passages } from "./passages.ts";
import { users } from "./users.ts";

const passageSnoozes = pgTable(
  "passage_snoozes",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passageId: uuid("passage_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    snoozedOn: date("snoozed_on", { mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("passage_snoozes_user_id_passage_id_idx").on(table.userId, table.passageId),
    index("passage_snoozes_passage_id_idx").on(table.passageId),
  ],
);

export { passageSnoozes };
