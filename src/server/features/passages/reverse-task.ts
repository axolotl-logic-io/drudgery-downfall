import { getColumns, type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import {
  type Inverse,
  type InverseOf,
  SAVED_ROW,
  type SavedRow,
} from "@/server/features/passages/passage-inverse.ts";
import { reversedCheckOff } from "@/server/features/passages/reverse-check-off.ts";
import { hasTextIn } from "@/server/features/passages/task-changes.ts";
import { placeBefore } from "@/server/features/passages/task-places.ts";
import { CHECKED_OFF_NOW, HAS_NO_CHECK_OFFS } from "@/server/shared/db/goal-today.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { weekdayList } from "@/server/shared/db/weekdays.ts";

const COLUMNS: readonly (readonly [string, PgColumn])[] = Object.entries(getColumns(tasks));

function eachColumn(part: (name: string, column: PgColumn) => SQL): SQL {
  return sql.join(
    COLUMNS.map(([name, column]) => part(name, column)),
    sql`, `,
  );
}

function columnType(column: PgColumn): SQL {
  // react-doctor-disable-next-line react-doctor/raw-sql-injection-risk -- the types come from our own table
  return sql.raw(`${column.getSQLType()}${"[]".repeat(column.dimensions)}`);
}

function savedRows(rows: readonly SavedRow[]): SQL {
  return sql`
    jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as saved (${eachColumn(
      (name, column) => sql`${sql.identifier(name)} ${columnType(column)}`,
    )})
  `;
}

const IS_AS_SAVED: SQL = sql`(
  tasks.text = saved.text
  and tasks.passage_id = saved."passageId"
  and tasks.task_number is not distinct from saved."taskNumber"
  and (case
    when tasks.recurring then ${HAS_NO_CHECK_OFFS}
    else ${CHECKED_OFF_NOW} = saved."checkedOff"
  end)
  and tasks.recurring = saved.recurring
  and tasks.cadence = saved.cadence
  and tasks.aim_times = saved."aimTimes"
  and tasks.days = saved.days
)`;

/** The label may be gone, and then the task comes back without one. */
function labelStill({ labelId }: SavedRow): SQL {
  return sql`(select id from goal_labels where id = ${labelId}::uuid)`;
}

function isTask({ id }: SavedRow): SQL {
  return sql`(
    tasks.id = ${id}
    and tasks.goal_id = (select id from open_goal)
  )`;
}

function hasRestoredText(inverse: Inverse): SQL {
  if (inverse.kind === "remove") {
    const { id, passageId, text } = inverse.before;
    return hasTextIn({ passageId, labelId: labelStill(inverse.before) }, [text], [id]);
  }
  if (
    (inverse.kind === "edit" || inverse.kind === "split") &&
    (inverse.before.text !== inverse.after.text || inverse.before.labelId !== inverse.after.labelId)
  ) {
    const added = inverse.kind === "split" ? inverse.added : [];
    return hasTextIn(
      { passageId: inverse.after.passageId, labelId: labelStill(inverse.before) },
      [inverse.before.text],
      [inverse.after, ...added].map(({ id }) => id),
    );
  }
  return sql`false`;
}

function isTextFree(inverse: Inverse): SQL {
  return sql`not exists (select from tasks where ${hasRestoredText(inverse)})`;
}

function restoredTask(inverse: InverseOf<"remove">): SQL {
  const { before, neighbour } = inverse;
  const passageId = sql`(select passage_id from ready)`;
  const { anchor, position } = placeBefore(passageId, neighbour);
  return sql`
    ready as (
      select id as passage_id from passages
      where id = ${before.passageId}
        and goal_id = (select id from open_goal)
        and not exists (select from tasks where id = ${before.id})
        and ${isTextFree(inverse)}
    ),
    ${anchor},
    moved as (
      update tasks set position = tasks.position + 1
      from anchor
      where tasks.passage_id = ${passageId}
        and tasks.position >= anchor.position
    ),
    task as (
      insert into tasks (${eachColumn((_, column) => sql`${sql.identifier(column.name)}`)})
      select ${eachColumn((name) => {
        if (name === "position") {
          return position;
        }
        return name === "labelId" ? labelStill(before) : sql`saved.${sql.identifier(name)}`;
      })}
      from ${savedRows([before])} cross join ready
      returning id
    )
  `;
}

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

function unedited(inverse: InverseOf<"edit">): SQL {
  const { before, after } = inverse;
  const varying = sql`'{position,checkedOff,labelId}'::text[]`;
  return sql`
    task as (
      update tasks
      set
        text = ${before.text},
        label_id = ${labelStill(before)},
        recurring = ${before.recurring},
        cadence = ${before.cadence},
        aim_times = ${before.aimTimes},
        days = ${weekdayList(before.days)},
        recurring_since =
          ${before.recurringSince?.toISOString() ?? null}::timestamptz,
        scheduled_since =
          ${before.scheduledSince?.toISOString() ?? null}::timestamptz
      where ${isTask(after)}
        and ${SAVED_ROW} - ${varying}
          = ${JSON.stringify(after)}::jsonb - ${varying}
        and tasks.label_id is not distinct from ${labelStill(after)}
        and ${isTextFree(inverse)}
      returning id
    )
  `;
}

function unsplit(inverse: InverseOf<"split">): SQL {
  const { before, after, added } = inverse;
  return sql`
    ready as (
      select id from tasks
      where ${isTask(after)}
        and text = ${after.text} and passage_id = ${after.passageId}
        and ${isTextFree(inverse)}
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

export { hasRestoredText, reversalOf };
