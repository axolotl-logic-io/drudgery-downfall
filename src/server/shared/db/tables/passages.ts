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
import {
  PASSAGE_KINDS,
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "#src/constants/features/passages/passages.ts";
import { CADENCES } from "#src/constants/features/streaks/streaks.ts";
import type { PassageId } from "#src/domain/features/passages/passage.ts";
import type { TaskId } from "#src/domain/features/passages/task.ts";
import type { GrimoireId } from "#src/domain/shared/ids.ts";
import { isOneLine } from "#src/server/shared/db/one-line.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { grimoires } from "./grimoires.ts";

function passageNameKey(name: PgColumn | string): SQL<string> {
  return sql<string>`lower(btrim(${name}, U&'\\0009\\000A\\000B\\000C\\000D\\0020\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000\\FEFF'))`;
}

const passages = pgTable(
  "passages",
  {
    id: uuid("id").$type<PassageId>().primaryKey().defaultRandom(),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    type: text("type", { enum: PASSAGE_KINDS }).notNull(),
    essayWordGoal: integer("essay_word_goal"),
    version: integer("version").notNull().default(0),
    pinnedPosition: integer("pinned_position"),
    pinnedRow: integer("pinned_row"),
  },
  (table) => [
    unique("passages_grimoire_id_id_unique").on(table.grimoireId, table.id),
    uniqueIndex("passages_grimoire_id_position_idx").on(
      table.grimoireId,
      table.position,
    ),
    uniqueIndex("passages_grimoire_id_name_idx").on(
      table.grimoireId,
      passageNameKey(table.name),
    ),
    check("passages_name_valid", isOneLine(table.name, PASSAGE_WORD_MAX)),
    check("passages_type_valid", isOneOf(table.type, PASSAGE_KINDS)),
    check(
      "passages_essay_word_goal_valid",
      sql`${table.essayWordGoal} is null or (${table.type} = 'essay' and ${table.essayWordGoal} > 0)`,
    ),
  ],
);

const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").$type<TaskId>().primaryKey().defaultRandom(),
    grimoireId: uuid("grimoire_id").$type<GrimoireId>().notNull(),
    passageId: uuid("passage_id").$type<PassageId>().notNull(),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    taskNumber: integer("task_number"),
    checkedOff: boolean("checked_off").notNull().default(false),
    checkedOffOn: date("checked_off_on", { mode: "string" }),
    recurring: boolean("recurring").notNull().default(false),
    recurringSince: timestamp("recurring_since", { withTimezone: true }),
    cadence: text("cadence", { enum: CADENCES }).notNull().default("daily"),
    movedAt: timestamp("moved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.grimoireId, table.passageId],
      foreignColumns: [passages.grimoireId, passages.id],
    }).onDelete("cascade"),
    index("tasks_passage_id_position_idx").on(table.passageId, table.position),
    uniqueIndex("tasks_grimoire_id_task_number_idx").on(
      table.grimoireId,
      table.taskNumber,
    ),
    check("tasks_text_valid", isOneLine(table.text, TASK_LINE_MAX)),
    check("tasks_cadence_valid", isOneOf(table.cadence, CADENCES)),
  ],
);

export { passageNameKey, passages, tasks };
