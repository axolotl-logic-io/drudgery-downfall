// The places of a list's items, as parts of one statement that starts with
// open_quest (openGrimoire in
// src/server/db/features/experience/check-off-parts.ts). The caller holds the
// quest's lock, so no other write changes the places until it ends. A
// statement must change each row in one place, so what a part saves in the
// item goes into the update that moves the others.
import { type SQL, sql } from "drizzle-orm";

// The id of the item that follows a list_items row in its list, or null, for
// a returning clause or a select list of that table.
const NEXT_ITEM: SQL = sql`(
  select following.id from list_items as following
  where following.list_id = list_items.list_id
    and following.position > list_items.position
  order by following.position, following.id
  limit 1
)`;

// The place that an item takes in the list before the neighbour, or at the
// end when the neighbour isn't there. anchor holds the neighbour's place,
// which the item takes once it and those after it make room.
function placeBefore(
  listId: SQL,
  neighbour: string | undefined,
): { readonly anchor: SQL; readonly position: SQL } {
  return {
    anchor: sql`
      anchor as (
        select position from list_items
        where id = ${neighbour ?? null}::uuid and list_id = ${listId}
      )
    `,
    position: sql`coalesce(
      (select position from anchor),
      (select max(position) + 1 from list_items where list_id = ${listId}),
      0
    )`,
  };
}

// Gives the item in ready its text, and makes room after it for count items
// from its place in ready.
function makeRoomAfter(text: string, count: number): SQL {
  return sql`
    update list_items
    set
      text = case when list_items.id = ready.id
        then ${text} else list_items.text end,
      position = case when list_items.id = ready.id
        then list_items.position
        else list_items.position + ${count}::integer end
    from ready
    where list_items.list_id = ready.list_id
      and (list_items.id = ready.id or list_items.position > ready.position)
  `;
}

export { makeRoomAfter, NEXT_ITEM, placeBefore };
