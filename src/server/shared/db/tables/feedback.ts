import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { UserId } from "#src/domain/shared/ids.ts";
import { FEEDBACK_MAX } from "#src/shared/constants/feedback.ts";
import { users } from "./users.ts";

// user_id is empty only when nobody was signed in.
const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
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
