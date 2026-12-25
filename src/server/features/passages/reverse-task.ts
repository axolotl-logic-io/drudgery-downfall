// Puts a task back as it was before a change
// (src/server/features/passages/passage-undo.ts), unless what the change saved
// has changed since. Each reversal is the parts of one statement
// (saveTaskChange in src/server/features/passages/passage-inverse.ts). Its part
// named ready or task checks the rows, so a reversal that is refused saves
// nothing.
import { getTableColumns, type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import {
  type Inverse,
  type InverseOf,
  SAVED_ROW,
  type SavedRow,
} from "@/server/features/passages/passage-inverse.ts";
import { reversedCheckOff } from "@/server/features/passages/reverse-check-off.ts";
import { placeBefore } from "@/server/features/passages/task-places.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

// The tasks columns, by the keys of SavedRow.
const COLUMNS: readonly (readonly [string, PgColumn])[] = Object.entries(
  getTableColumns(tasks),
);

// One part of a statement for each column, separated by commas.
function eachColumn(part: (name: string, column: PgColumn) => SQL): SQL {
  return sql.join(
    COLUMNS.map(([name, column]) => part(name, column)),
    sql`, `,
  );
}

// The saved tasks as rows, whose columns have the names of SavedRow.
function savedRows(rows: readonly SavedRow[]): SQL {
  return sql`
    jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as saved (${eachColumn(
      (name, column) =>
        sql`${sql.identifier(name)} ${sql.raw(column.getSQLType())}`,
    )})
  `;
}

// Whether the tasks row still has the content and task state of the
// saved row.
const IS_AS_SAVED: SQL = sql`(
  tasks.text = saved.text
  and tasks.passage_id = saved."passageId"
  and tasks.task_number is not distinct from saved."taskNumber"
  and ${CHECKED_OFF_NOW} = saved."checkedOff"
  and tasks.recurring = saved.recurring
  and tasks.cadence = saved.cadence
)`;

// The task in the change's grimoire, for a where clause on tasks.
function isTask({ id }: SavedRow): SQL {
  return sql`(
    tasks.id = ${id}
    and tasks.grimoire_id = (select id from open_grimoire)
  )`;
}

// Puts back a task that isn't there: before the task that followed it, if that
// is still in the passage, or at the end.
function restoredTask({ before, neighbour }: InverseOf<"remove">): SQL {
  const passageId = sql`(select passage_id from ready)`;
  const { anchor, position } = placeBefore(passageId, neighbour);
  return sql`
    ready as (
      select id as passage_id from passages
      where id = ${before.passageId}
        and grimoire_id = (select id from open_grimoire)
        and not exists (select from tasks where id = ${before.id})
    ),
    ${anchor},
    moved as (
      update tasks set position = tasks.position + 1
      from anchor
      where tasks.passage_id = ${passageId}
        and tasks.position >= anchor.position
    ),
    task as (
      insert into tasks (${eachColumn(
        (_, column) => sql`${sql.identifier(column.name)}`,
      )})
      select ${eachColumn((name) =>
        name === "position" ? position : sql`saved.${sql.identifier(name)}`,
      )}
      from ${savedRows([before])} cross join ready
      returning id
    )
  `;
}

// Removes a task that is still as the change saved it.
function removedTask(after: SavedRow): SQL {
  return sql`
    task as (
      delete from tasks
      using ${savedRows([after])}
      where ${isTask(after)} and ${IS_AS_SAVED}
      returning tasks.id
    )
  `;
}

// Gives an edited task its text and cadence back, unless anyone has changed it
// since. Two of its values can differ without a change to it: its position when
// other tasks move, and checkedOff when its period passes. A check-off or an
// uncheck also changes checkedOffOn.
function unedited({ before, after }: InverseOf<"edit">): SQL {
  const varying = sql`'{position,checkedOff}'::text[]`;
  return sql`
    task as (
      update tasks
      set
        text = ${before.text},
        recurring = ${before.recurring},
        cadence = ${before.cadence},
        recurring_since =
          ${before.recurringSince?.toISOString() ?? null}::timestamptz
      where ${isTask(after)}
        and ${SAVED_ROW} - ${varying}
          = ${JSON.stringify(after)}::jsonb - ${varying}
      returning id
    )
  `;
}

// Gives a split task its text back and removes the parts that the split added,
// if all of them are still as it saved them.
function unsplit({ before, after, added }: InverseOf<"split">): SQL {
  return sql`
    ready as (
      select id from tasks
      where ${isTask(after)}
        and text = ${after.text} and passage_id = ${after.passageId}
        and not exists (
          select from ${savedRows(added)}
          where not exists (
            select from tasks
            where tasks.id = saved.id and ${IS_AS_SAVED}
          )
        )
    ),
    removed as (
      delete from tasks
      using ${savedRows(added)}
      where tasks.id = saved.id and exists (select from ready)
    ),
    task as (
      update tasks set text = ${before.text}
      where id = (select id from ready)
      returning id
    )
  `;
}

// The parts that reverse the change.
function reversalOf(inverse: Inverse): SQL {
  switch (inverse.kind) {
    case "add":
      return removedTask(inverse.after);
    case "edit":
      return unedited(inverse);
    case "split":
      return unsplit(inverse);
    case "check":
      return reversedCheckOff(inverse);
    case "remove":
      return restoredTask(inverse);
    default:
      return inverse satisfies never;
  }
}

export { reversalOf };
