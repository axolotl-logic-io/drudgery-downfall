import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { passages, spells } from "./passages.ts";
import { users } from "./users.ts";

// Retired: activities are now the spells of Schedule passages. The live
// build reads these tables until this release replaces it, so a later
// migration drops them.
const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    start: date("start", { mode: "string" }).notNull(),
    end: date("end", { mode: "string" }).notNull(),
    days: integer("days").array().notNull(),
    color: integer("color").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activities_user_created_idx").on(
      table.userId,
      table.createdAt,
      table.id,
    ),
    check(
      "activities_name_valid",
      sql`char_length(btrim(${table.name})) between 1 and 80`,
    ),
    check("activities_date_range_valid", sql`${table.start} <= ${table.end}`),
    check(
      "activities_days_valid",
      sql`cardinality(${table.days}) > 0 and ${table.days} <@ ARRAY[0,1,2,3,4,5,6]`,
    ),
    check("activities_color_valid", sql`${table.color} in (0, 1, 2)`),
  ],
);

const activityPassages = pgTable(
  "activity_passages",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    passageId: uuid("passage_id")
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
  },
  (table) => [
    unique("activity_passages_link_key").on(table.activityId, table.passageId),
  ],
);

const activityTasks = pgTable(
  "activity_tasks",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .notNull()
      .references(() => spells.id, { onDelete: "cascade" }),
  },
  (table) => [
    unique("activity_tasks_link_key").on(table.activityId, table.taskId),
  ],
);

export { activities, activityPassages, activityTasks };
