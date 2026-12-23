import { type SQL, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  type PgColumn,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
// Relative imports: drizzle-kit loads this file without the @/ alias.
import { PASSAGE_KINDS } from "../../../../constants/features/passages/passages.ts";
import {
  EVERY_DAY,
  SCHEDULE_COLORS,
} from "../../../../constants/features/schedules/schedules.ts";
import { CADENCES } from "../../../../constants/features/streaks/streaks.ts";
import { MINUTES_PER_DAY } from "../../../../constants/shared/time.ts";
import type { PassageId } from "../../../../domain/features/passages/passage.ts";
import type { TaskId } from "../../../../domain/features/passages/task.ts";
import type { ScheduleColor } from "../../../../domain/features/schedules/passage-schedule.ts";
import type { GrimoireId } from "../../../../domain/shared/ids.ts";
import { isOneOf } from "../one-of.ts";
import { quests } from "./grimoires.ts";

// Trim the same whitespace as the list name form, including nonbreaking spaces.
function passageNameKey(name: PgColumn | string): SQL<string> {
  return sql<string>`lower(btrim(${name}, U&'\\0009\\000A\\000B\\000C\\000D\\0020\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000\\FEFF'))`;
}

const passages = pgTable(
  "lists",
  {
    id: uuid("id").$type<PassageId>().primaryKey().defaultRandom(),
    questId: uuid("quest_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    type: text("type", { enum: PASSAGE_KINDS }).notNull(),
    essayWordGoal: integer("essay_word_goal"),
    version: integer("version").notNull().default(0),
    // The list's place among the quest's pinned lists, which its Overview
    // shows in full, for everyone in the quest; null while it isn't
    // pinned. Only the order matters, so the places may have gaps.
    pinnedPosition: integer("pinned_position"),
    pinnedRow: integer("pinned_row"),
  },
  (table) => [
    unique("lists_quest_id_id_key").on(table.questId, table.id),
    uniqueIndex("lists_quest_position_idx").on(table.questId, table.position),
    uniqueIndex("lists_quest_name_idx").on(
      table.questId,
      passageNameKey(table.name),
    ),
    check("lists_type_valid", isOneOf(table.type, PASSAGE_KINDS)),
    check(
      "lists_essay_word_goal_valid",
      sql`${table.essayWordGoal} is null or (${table.type} = 'essay' and ${table.essayWordGoal} > 0)`,
    ),
  ],
);

const tasks = pgTable(
  "list_items",
  {
    id: uuid("id").$type<TaskId>().primaryKey().defaultRandom(),
    questId: uuid("quest_id").$type<GrimoireId>().notNull(),
    listId: uuid("list_id").$type<PassageId>().notNull(),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    taskNumber: integer("task_number"),
    checkedOff: boolean("checked_off").notNull().default(false),
    // The quest owner's calendar date when the task was checked off. A
    // recurring task counts as checked off only in the day, week or month
    // that holds that date, by its cadence.
    checkedOffOn: date("checked_off_on", { mode: "string" }),
    recurring: boolean("recurring").notNull().default(false),
    recurringSince: timestamp("recurring_since", { withTimezone: true }),
    // How often a recurring task repeats. A one-off task keeps the cadence
    // it last had, which it takes again if it is made recurring.
    cadence: text("cadence", { enum: CADENCES }).notNull().default("daily"),
    movedAt: timestamp("moved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.questId, table.listId],
      foreignColumns: [passages.questId, passages.id],
    }).onDelete("cascade"),
    index("list_items_list_position_idx").on(table.listId, table.position),
    uniqueIndex("list_items_quest_task_number_idx").on(
      table.questId,
      table.taskNumber,
    ),
    check("list_items_cadence_valid", isOneOf(table.cadence, CADENCES)),
  ],
);

// When a passage takes place: every week on its days, from its start minute
// up to its end minute, in its owner's time zone
// (src/server/features/schedules/schedule-hours.ts). While it does, the
// header shows the passage's name in the schedule's color.
const passageSchedules = pgTable(
  "passage_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    days: integer("days").array().notNull(),
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
    color: integer("color").$type<ScheduleColor>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("passage_schedules_list_idx").on(table.listId),
    check(
      "passage_schedules_days_valid",
      sql`cardinality(${table.days}) > 0 and ${table.days} <@ ARRAY[${sql.raw(EVERY_DAY.join(","))}]`,
    ),
    check(
      "passage_schedules_minutes_valid",
      sql`${table.startMinute} >= 0 and ${table.startMinute} < ${table.endMinute} and ${table.endMinute} < ${MINUTES_PER_DAY}`.inlineParams(),
    ),
    check(
      "passage_schedules_color_valid",
      isOneOf(table.color, SCHEDULE_COLORS),
    ),
  ],
);

export { passageNameKey, passageSchedules, passages, tasks };
