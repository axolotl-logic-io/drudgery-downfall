// Puts a list item back as it was before a change
// (src/server/features/passages/passage-undo.ts), unless what the change
// saved has changed since. Each reversal is the parts of one statement
// (saveTaskChange in src/server/features/passages/passage-inverse.ts). Its
// part named ready or task checks the rows, so a reversal that is refused
// saves nothing.
import { type SQL, sql } from "drizzle-orm";
import {
  makeRoomAfter,
  NEXT_ITEM,
  placeBefore,
} from "@/server/features/passages/item-places.ts";
import {
  flipped,
  type Inverse,
  isSameCadence,
  type SavedRow,
} from "@/server/features/passages/passage-inverse.ts";
import { reversedCheckOff } from "@/server/features/passages/reverse-check-off.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";

// How to reverse a change: the inverse that makes it again, as far as it is
// known before the statement, and the statement's parts.
interface Reversal {
  readonly inverse: Inverse;
  readonly parts: SQL;
}

// An item before and after a change that it was there for.
interface ItemChange {
  readonly before: SavedRow;
  readonly after: SavedRow;
}

// The saved items as rows, whose columns have the names of SavedRow.
function savedRows(items: readonly SavedRow[]): SQL {
  return sql`
    jsonb_to_recordset(${JSON.stringify(items)}::jsonb) as saved (
      id uuid, "questId" uuid, "listId" uuid, position integer, text text,
      "taskNumber" integer, "checkedOff" boolean, "checkedOffOn" date,
      recurring boolean, cadence text, "createdAt" timestamptz,
      "movedAt" timestamptz, "recurringSince" timestamptz
    )
  `;
}

// The insert of the saved items that from gives as rows named saved, each at
// its position.
function reinserted(from: SQL, position: SQL): SQL {
  return sql`
    insert into list_items (
      id, quest_id, list_id, position, text, task_number, checked_off,
      checked_off_on, recurring, cadence, created_at, moved_at, recurring_since
    )
    select
      id, "questId", "listId", ${position}, text, "taskNumber", "checkedOff",
      "checkedOffOn", recurring, cadence, "createdAt", "movedAt",
      "recurringSince"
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

// The item in the change's quest, for a where clause on list_items.
function isItem({ id }: SavedRow): SQL {
  return sql`(
    list_items.id = ${id}
    and list_items.quest_id = (select id from open_quest)
  )`;
}

// Puts back an item that isn't there: before the item that followed it, if
// that is still in the list, or at the end.
function restoredItem(before: SavedRow, neighbour: string | undefined): SQL {
  const listId = sql`(select list_id from ready)`;
  const { anchor, position } = placeBefore(listId, neighbour);
  return sql`
    ready as (
      select id as list_id from lists
      where id = ${before.listId} and quest_id = (select id from open_quest)
        and not exists (select from list_items where id = ${before.id})
    ),
    ${anchor},
    moved as (
      update list_items set position = list_items.position + 1
      from anchor
      where list_items.list_id = ${listId}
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

// Removes an item that is still as the change saved it.
function removedItem(after: SavedRow): SQL {
  return sql`
    task as (
      delete from list_items
      using ${savedRows([after])}
      where ${isItem(after)} and ${IS_AS_SAVED}
      returning jsonb_strip_nulls(
        jsonb_build_object('neighbour', ${NEXT_ITEM})
      ) as saved
    )
  `;
}

// Reverses only the fields that still have the values the edit saved. The
// inverse then holds what this left, which also limits the next reversal to
// the fields it reversed.
function unedited({ before, after }: ItemChange): SQL {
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
        from list_items where ${isItem(after)}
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

// The item, if it still has the text and the list that a split left it.
function splitItem(after: SavedRow): SQL {
  return sql`
    select id, list_id, position from list_items
    where ${isItem(after)}
      and text = ${after.text} and list_id = ${after.listId}
  `;
}

// Gives a split item its text back and removes the parts that the split
// added, if all of them are still as it saved them.
function unsplit(
  { before, after }: ItemChange,
  added: readonly SavedRow[],
): SQL {
  return sql`
    ready as (
      select id from (${splitItem(after)}) as item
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

// Splits the item again, with the same parts right after it.
function splitAgain(
  { before, after }: ItemChange,
  added: readonly SavedRow[],
): SQL {
  const place = sql`
    ready.position
      + (row_number() over (order by saved.position))::integer
  `;
  const parts = sql`(select saved.*, ${place} as place
    from ${savedRows(added)} cross join ready) as saved`;
  return sql`
    ready as (${splitItem(after)}),
    moved as (${makeRoomAfter(before.text, added.length)}),
    restored as (${reinserted(parts, sql`place`)}),
    task as (select '{}'::jsonb as saved from ready)
  `;
}

function changedBack(inverse: Inverse, change: ItemChange): SQL | undefined {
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
      parts: restoredItem(before, neighbour),
    };
  }
  if (after !== undefined) {
    return { inverse: flipped(inverse), parts: removedItem(after) };
  }
  return undefined;
}

export { reversalOf };
