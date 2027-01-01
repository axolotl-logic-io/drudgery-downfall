import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  snakeCase,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { nameKey } from "@/server/shared/db/name-key.ts";
import { isOneLine } from "@/server/shared/db/one-line.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { areWeekdays } from "@/server/shared/db/weekdays.ts";
import {
  LIST_PASSAGE_KINDS,
  PASSAGE_KINDS,
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/shared/constants/passages.ts";
import { AIM_TIMES, EVERY_DAY, NO_DAYS } from "@/shared/constants/schedules.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { goalLabels } from "./goal-labels.ts";
import { goals } from "./goals.ts";

const passages = snakeCase.table(
  "passages",
  {
    id: uuid().$type<PassageId>().primaryKey().defaultRandom(),
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    // Empty for a goal's habits, tasks and tallies, which the site names.
    name: text(),
    type: text({ enum: PASSAGE_KINDS }).notNull(),
    essayWordGoal: integer(),
    version: integer().notNull().default(0),
    // The weekdays of an essay or a Zotero list. Items in a list have their own.
    days: integer()
      .array()
      .notNull()
      .default([...NO_DAYS]),
    pinnedPosition: integer(),
    pinnedRow: integer(),
  },
  (table) => [
    unique("passages_goal_id_id_unique").on(table.goalId, table.id),
    uniqueIndex("passages_goal_id_position_idx").on(table.goalId, table.position),
    uniqueIndex("passages_goal_id_name_idx").on(table.goalId, nameKey(table.name)),
    uniqueIndex("passages_goal_id_list_kind_idx")
      .on(table.goalId, table.type)
      .where(isOneOf(table.type, LIST_PASSAGE_KINDS)),
    check(
      "passages_named_valid",
      sql`(${table.name} is null) = (${isOneOf(table.type, LIST_PASSAGE_KINDS)})`,
    ),
    check("passages_name_valid", isOneLine(table.name, PASSAGE_WORD_MAX)),
    check("passages_days_valid", areWeekdays(table.days)),
    check("passages_type_valid", isOneOf(table.type, PASSAGE_KINDS)),
    check(
      "passages_essay_word_goal_valid",
      sql`${table.essayWordGoal} is null or (${table.type} = 'essay' and ${table.essayWordGoal} > 0)`,
    ),
  ],
);

const tasks = snakeCase.table(
  "tasks",
  {
    id: uuid().$type<TaskId>().primaryKey().defaultRandom(),
    goalId: uuid().$type<GoalId>().notNull(),
    passageId: uuid().$type<PassageId>().notNull(),
    labelId: uuid()
      .$type<LabelId>()
      .references(() => goalLabels.id, { onDelete: "set null" }),
    position: integer().notNull(),
    text: text().notNull(),
    taskNumber: integer(),
    checkedOff: boolean().notNull().default(false),
    checkedOffOn: date({ mode: "string" }),
    recurring: boolean().notNull().default(false),
    recurringSince: timestamp({ withTimezone: true }),
    days: integer()
      .array()
      .notNull()
      .default([...EVERY_DAY]),
    aimTimes: integer().notNull().default(1),
    // When the days or the aim last changed. Empty if they never did.
    scheduledSince: timestamp({ withTimezone: true }),
    // The period that a habit's aim covers: a day, a week or a month.
    cadence: text({ enum: CADENCES }).notNull().default("daily"),
    movedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.goalId, table.passageId],
      foreignColumns: [passages.goalId, passages.id],
    }).onDelete("cascade"),
    index("tasks_label_id_idx").on(table.labelId),
    index("tasks_passage_id_position_idx").on(table.passageId, table.position),
    uniqueIndex("tasks_goal_id_task_number_idx").on(table.goalId, table.taskNumber),
    check("tasks_text_valid", isOneLine(table.text, TASK_LINE_MAX)),
    check("tasks_days_valid", areWeekdays(table.days)),
    check(
      "tasks_aim_times_valid",
      sql`${table.aimTimes} between ${AIM_TIMES.min} and ${AIM_TIMES.max}`.inlineParams(),
    ),
    check("tasks_cadence_valid", isOneOf(table.cadence, CADENCES)),
  ],
);

export { passages, tasks };
