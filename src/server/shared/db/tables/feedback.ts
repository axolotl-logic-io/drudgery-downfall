import { sql } from "drizzle-orm";
import { check, index, snakeCase, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { FEEDBACK_MAX } from "@/shared/constants/feedback.ts";
import { users } from "./users.ts";

// user_id is empty only when nobody was signed in.
const feedback = snakeCase.table(
  "feedback",
  {
    id: uuid().primaryKey().defaultRandom(),
    sentAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    text: text().notNull(),
  },
  (table) => [
    index("feedback_user_id_sent_at_idx").on(table.userId, table.sentAt),
    check(
      "feedback_text_valid",
      sql`char_length(${table.text}) between 1 and ${FEEDBACK_MAX}`.inlineParams(),
    ),
  ],
);

export { feedback };
