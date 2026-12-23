// Moves of one list item: to another place in its list, or to another list.
// Neither has an Undo. Both expire the open Redo of the lists they change.
import { sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import { placeBefore } from "@/server/features/passages/item-places.ts";
import type { SavedChange } from "@/server/features/passages/passage-inverse.ts";
import {
  destinationGrimoire,
  isLocked,
  lockAndRelocate,
  lockRelocation,
  movingItems,
  relocatedItems,
} from "@/server/features/passages/passage-moves.ts";
import type {
  ChangeOf,
  RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockGrimoires,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";

// Moves an item among its list's others: before the given one, or last. The
// items then have the places 0, 1, 2 and so on.
async function placeItem(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  { id, before }: ChangeOf<"place">,
): Promise<RefusedChange | SavedChange> {
  if ((await lockGrimoires(tx, user, [questId])) === "missing") {
    return "missing";
  }
  const { rows } = await tx.execute<{ version: number | null }>(sql`
    with open_quest as (${openGrimoire(user, questId)}),
    item as (
      select id, position,
        row_number() over (order by position, id)::integer - 1 as place
      from list_items
      where list_id = ${listId} and quest_id = (select id from open_quest)
    ),
    others as (
      select id, row_number() over (order by place)::integer - 1 as place
      from item where id <> ${id}
    ),
    target as (
      select
        item.place as origin,
        case when ${before === undefined}::boolean
          then (select count(*)::integer from others)
          else (select place from others where id = ${before ?? null}::uuid)
        end as place
      from item where id = ${id}
    ),
    arranged as (
      select ${id}::uuid as id, place from target
      union all
      select others.id, others.place + (others.place >= target.place)::integer
      from others cross join target
    ),
    moved as (
      update list_items set position = arranged.place
      from arranged
      where list_items.id = arranged.id
        and list_items.position <> arranged.place
        and exists (select from target where place <> origin)
    ),
    passage as (
      update lists set version = version + 1
      where id = ${listId} and quest_id = (select id from open_quest)
        and exists (select from target where place <> origin)
      returning version
    )
    select passage.version from target left join passage on true
    where target.place is not null
  `);
  const [row] = rows;
  if (row === undefined) {
    return "missing";
  }
  if (row.version === null) {
    return "unchanged";
  }
  return { version: row.version };
}

// Moves an item to another list, whose quest must be Active: before the given
// item there, or last. Saves the version of the list it leaves.
async function moveItem(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  change: ChangeOf<"move">,
): Promise<RefusedChange | SavedChange> {
  const { id, before } = change;
  const move = {
    source: questId,
    destination: change.destinationGrimoire ?? questId,
  };
  const item = sql`(list_items.id = ${id} and list_items.list_id = ${listId})`;
  const target = sql`(select id from target)`;
  const { anchor, position } = placeBefore(target, before);
  return await lockAndRelocate(
    () =>
      lockRelocation(tx, user, { ...move, items: item }, { needsActive: true }),
    async (locked) => {
      const { rows } = await tx.execute<{
        isLocked: boolean;
        version: number | null;
      }>(sql`
        with open_quest as (${openGrimoire(user, questId)}),
        destination as (${destinationGrimoire(user, move)}),
        found as (
          select ${isLocked(locked)} as is_locked from list_items
          where ${item} and quest_id = (select id from open_quest)
        ),
        target as (
          select id, type from lists
          where id = ${change.destination} and id <> ${listId}
            and quest_id = (select id from destination)
            and type in ('task', 'tally')
        ),
        kind as (select type = 'task' as is_task from target),
        ${movingItems(sql`
          ${item} and ${isLocked(locked)} and exists (select from target)
        `)},
        ${anchor},
        placed as (
          select id, ${target} as list_id, ${position} as position from moving
          union all
          select list_items.id, list_id, list_items.position + 1
          from list_items
            join anchor on list_items.position >= anchor.position
          where list_id = ${target} and exists (select from moving)
        ),
        ${relocatedItems({ isChangingGrimoire: move.source !== move.destination })},
        passage as (
          update lists set version = version + 1
          where id in (${listId}, ${change.destination})
            and exists (select from moving)
          returning id, version
        )
        select
          is_locked as "isLocked",
          (select version from passage where id = ${listId}) as version
        from found
      `);
      const [row] = rows;
      if (row === undefined) {
        return "missing";
      }
      if (!row.isLocked) {
        return "unlocked";
      }
      if (change.destination === listId) {
        return "unchanged";
      }
      if (row.version === null) {
        return "missing";
      }
      return { version: row.version };
    },
  );
}

export { moveItem, placeItem };
