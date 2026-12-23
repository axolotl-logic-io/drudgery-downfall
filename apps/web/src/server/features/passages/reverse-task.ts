// Puts a task back as it was before a change
// (src/server/features/passages/passage-undo.ts), unless what the change saved
// has changed since. Each reversal is the parts of one statement
// (saveTaskChange in src/server/features/passages/passage-inverse.ts). Its part
// named ready or task checks the rows, so a reversal that is refused saves
// nothing.
import { getTableColumns, type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import {
  asStored,
  flipped,
  type Inverse,
  isSameCadence,
  type SavedRow,
} from "@/server/features/passages/passage-inverse.ts";
import { reversedCheckOff } from "@/server/features/passages/reverse-check-off.ts";
import {
  makeRoomAfter,
  NEXT_TASK,
  placeBefore,
} from "@/server/features/passages/task-places.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

// How to reverse a change: the inverse that makes it again, as far as it is
// known before the statement, and the statement's parts.
interface Reversal {
  readonly inverse: Inverse;
  readonly parts: SQL;
}

// A task before and after a change that it was there for.
interface TaskChangeSides {
  readonly before: SavedRow;
  readonly after: SavedRow;
}

// The list_items columns, by the keys of SavedRow.
const COLUMNS: readonly (readonly [string, PgColumn])[] = Object.entries(
  asStored(getTableColumns(tasks)),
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

// The insert of the saved tasks that from gives as rows named saved, each at
// its position.
function reinserted(from: SQL, position: SQL): SQL {
  return sql`
    insert into list_items (${eachColumn(
      (_, column) => sql`${sql.identifier(column.name)}`,
    )})
    select ${eachColumn((name) =>
      name === "position" ? position : sql`saved.${sql.identifier(name)}`,
    )}
    from ${from}
  `;
}

// Whether the list_items row still has the content and task state of the
// saved row.
const IS_AS_SAVED: SQL = sql`(
  list_items.text = saved.text
  and list_items.list_id = saved."listId"
  and list_items.task_number is not distinct from saved."taskNumber"
  and ${CHECKED_OFF_NOW} = saved."checkedOff"
  and list_items.recurring = saved.recurring
  and list_items.cadence = saved.cadence
)`;

// The task in the change's grimoire, for a where clause on list_items.
function isTask({ id }: SavedRow): SQL {
  return sql`(
    list_items.id = ${id}
    and list_items.quest_id = (select id from open_grimoire)
  )`;
}

// Puts back a task that isn't there: before the task that followed it, if that
// is still in the passage, or at the end.
function restoredTask(before: SavedRow, neighbour: string | undefined): SQL {
  const passageId = sql`(select list_id from ready)`;
  const { anchor, position } = placeBefore(passageId, neighbour);
  return sql`
    ready as (
      select id as list_id from lists
      where id = ${before.listId} and quest_id = (select id from open_grimoire)
        and not exists (select from list_items where id = ${before.id})
    ),
    ${anchor},
    moved as (
      update list_items set position = list_items.position + 1
      from anchor
      where list_items.list_id = ${passageId}
        and list_items.position >= anchor.position
    ),
    task as (
      ${reinserted(sql`${savedRows([before])} cross join ready`, position)}
      returning jsonb_build_object(
        'after', ${JSON.stringify(before)}::jsonb
          || jsonb_build_object('position', position)
      ) as saved
    )
  `;
}

// Removes a task that is still as the change saved it.
function removedTask(after: SavedRow): SQL {
  return sql`
    task as (
      delete from list_items
      using ${savedRows([after])}
      where ${isTask(after)} and ${IS_AS_SAVED}
      returning jsonb_strip_nulls(
        jsonb_build_object('neighbour', ${NEXT_TASK})
      ) as saved
    )
  `;
}

// Reverses only the fields that still have the values the edit saved. The
// inverse then holds what this left, which also limits the next reversal to
// the fields it reversed.
function unedited({ before, after }: TaskChangeSides): SQL {
  const isTextChanged = before.text !== after.text;
  const isRepeatChanged = !isSameCadence(before, after);
  const since = after.recurringSince?.toISOString() ?? null;
  const keptText = JSON.stringify({ text: after.text });
  const keptRepeat = JSON.stringify({
    recurring: after.recurring,
    cadence: after.cadence,
    recurringSince: after.recurringSince ?? null,
  });
  return sql`
    ready as (
      select *,
        is_text_as_saved and ${isTextChanged}::boolean as has_text,
        is_repeat_as_saved and ${isRepeatChanged}::boolean as has_repeat
      from (
        select
          id,
          text = ${after.text} as is_text_as_saved,
          task_number is not distinct from ${after.taskNumber}::integer
            and recurring = ${after.recurring}
            and cadence = ${after.cadence}
            and date_trunc('milliseconds', recurring_since)
              is not distinct from ${since}::timestamptz as is_repeat_as_saved
        from list_items where ${isTask(after)}
      ) as current
    ),
    task as (
      update list_items
      set
        text = case when has_text then ${before.text} else text end,
        recurring = case when has_repeat
          then ${before.recurring} else recurring end,
        cadence = case when has_repeat then ${before.cadence} else cadence end,
        recurring_since = case when has_repeat
          then ${before.recurringSince?.toISOString() ?? null}::timestamptz
          else recurring_since end
      from ready
      where list_items.id = ready.id and (has_text or has_repeat)
      returning jsonb_build_object(
        'after', ${JSON.stringify(before)}::jsonb
          || case when is_text_as_saved then '{}' else ${keptText}::jsonb end
          || case when is_repeat_as_saved then '{}'
            else ${keptRepeat}::jsonb end
      ) as saved
    )
  `;
}

// The task, if it still has the text and the passage that a split left it.
function splitTask(after: SavedRow): SQL {
  return sql`
    select id, list_id, position from list_items
    where ${isTask(after)}
      and text = ${after.text} and list_id = ${after.listId}
  `;
}

// Gives a split task its text back and removes the parts that the split added,
// if all of them are still as it saved them.
function unsplit(
  { before, after }: TaskChangeSides,
  added: readonly SavedRow[],
): SQL {
  return sql`
    ready as (
      select id from (${splitTask(after)}) as split_task
      where not exists (
        select from ${savedRows(added)}
        where not exists (
          select from list_items
          where list_items.id = saved.id and ${IS_AS_SAVED}
        )
      )
    ),
    removed as (
      delete from list_items
      using ${savedRows(added)}
      where list_items.id = saved.id and exists (select from ready)
    ),
    task as (
      update list_items set text = ${before.text}
      where id = (select id from ready)
      returning '{}'::jsonb as saved
    )
  `;
}

// Splits the task again, with the same parts right after it.
function splitAgain(
  { before, after }: TaskChangeSides,
  added: readonly SavedRow[],
): SQL {
  const place = sql`
    ready.position
      + (row_number() over (order by saved.position))::integer
  `;
  const parts = sql`(select saved.*, ${place} as place
    from ${savedRows(added)} cross join ready) as saved`;
  return sql`
    ready as (${splitTask(after)}),
    moved as (${makeRoomAfter(before.text, added.length)}),
    restored as (${reinserted(parts, sql`place`)}),
    task as (select '{}'::jsonb as saved from ready)
  `;
}

function changedBack(
  inverse: Inverse,
  change: TaskChangeSides,
): SQL | undefined {
  const { kind, redo, added = [] } = inverse;
  if (kind === "edit") {
    return unedited(change);
  }
  if (kind === "check") {
    return reversedCheckOff(inverse, change);
  }
  if (kind !== "split") {
    return undefined;
  }
  if (redo !== true) {
    return unsplit(change, added);
  }
  if (added.length === 0) {
    return undefined;
  }
  return splitAgain(change, added);
}

// How to reverse the change. Undefined when the change left nothing to put
// back.
function reversalOf(inverse: Inverse): Reversal | undefined {
  const { before, after, neighbour } = inverse;
  if (before !== undefined && after !== undefined) {
    const parts = changedBack(inverse, { before, after });
    if (parts === undefined) {
      return undefined;
    }
    return { inverse: flipped(inverse), parts };
  }
  if (before !== undefined) {
    return {
      inverse: flipped(inverse),
      parts: restoredTask(before, neighbour),
    };
  }
  if (after !== undefined) {
    return { inverse: flipped(inverse), parts: removedTask(after) };
  }
  return undefined;
}

export { reversalOf };
