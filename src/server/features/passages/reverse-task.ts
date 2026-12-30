import { getTableColumns, type SQL, sql } from "drizzle-orm";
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
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const COLUMNS: readonly (readonly [string, PgColumn])[] = Object.entries(getTableColumns(tasks));

function eachColumn(part: (name: string, column: PgColumn) => SQL): SQL {
  return sql.join(
    COLUMNS.map(([name, column]) => part(name, column)),
    sql`, `,
  );
}

function savedRows(rows: readonly SavedRow[]): SQL {
  return sql`
    jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as saved (${eachColumn(
      // react-doctor-disable-next-line react-doctor/raw-sql-injection-risk -- the types come from our own table
      (name, column) => sql`${sql.identifier(name)} ${sql.raw(column.getSQLType())}`,
    )})
  `;
}

const IS_AS_SAVED: SQL = sql`(
  tasks.text = saved.text
  and tasks.passage_id = saved."passageId"
  and tasks.task_number is not distinct from saved."taskNumber"
  and ${CHECKED_OFF_NOW} = saved."checkedOff"
  and tasks.recurring = saved.recurring
  and tasks.cadence = saved.cadence
)`;

function isTask({ id }: SavedRow): SQL {
  return sql`(
    tasks.id = ${id}
    and tasks.grimoire_id = (select id from open_grimoire)
  )`;
}

function hasRestoredText(inverse: Inverse): SQL {
  if (inverse.kind === "remove") {
    const { id, passageId, text } = inverse.before;
    return hasTextIn(passageId, [text], [id]);
  }
  if (
    (inverse.kind === "edit" || inverse.kind === "split") &&
    inverse.before.text !== inverse.after.text
  ) {
    const added = inverse.kind === "split" ? inverse.added : [];
    return hasTextIn(
      inverse.after.passageId,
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
        and grimoire_id = (select id from open_grimoire)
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
      select ${eachColumn((name) =>
        name === "position" ? position : sql`saved.${sql.identifier(name)}`,
      )}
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
