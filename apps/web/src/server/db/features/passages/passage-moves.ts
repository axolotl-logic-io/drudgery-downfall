// Moves of list items to another list, quest or kind of list, for a passage
// that moves or changes kind and for one item that moves. Each takes two
// statements. The first locks the quests and the items that may move. The
// second reads what it needs, checks it and saves everything, because the
// first can't see what another write saved while it waited.
import { type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/db/features/experience/check-off-parts.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { CHECKED_OFF_NOW } from "@/server/db/shared/grimoire-today.ts";
import { lockedGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";

interface Relocation {
  // The quest that the items leave, and the one they go to, which may be the
  // same.
  readonly source: GrimoireId;
  readonly destination: GrimoireId;
  // The list_items rows that may move, as a condition.
  readonly items: SQL;
}

// Locks the acting account, the quests and the items, and answers the ids of
// the items. A tally's new total locks its item but not its quest, so without
// the items' locks a total could stay behind in the source. "missing" when a
// quest is gone or isn't open to user, or isn't Active when it gains items.
async function lockRelocation(
  tx: Transaction,
  user: UserId,
  { source, destination, items }: Relocation,
  { needsActive }: { readonly needsActive: boolean },
): Promise<readonly string[] | "missing"> {
  const quest = lockedGrimoires(tx, user, [source, destination]);
  const { rows } = await tx.execute<{ isOpen: boolean; items: string[] }>(sql`
    with quest as (${quest._.sql}),
    item as (
      select id from list_items
      where ${items} and quest_id = any(array(select id from quest))
      order by id
      for update
    )
    select
      exists (select from quest where id = ${source}) and exists (
        select from quest where id = ${destination}
          and (status = 'active' or not ${needsActive}::boolean)
      ) as "isOpen",
      array(select id::text from item) as items
  `);
  const [row] = rows;
  if (row?.isOpen !== true) {
    return "missing";
  }
  return row.items;
}

// Locks what a relocation needs and saves it, given the ids of the locked
// items. save answers "unlocked", saving nothing, when another write put an
// item in the list while the lock waited for the quest. This then does both
// again: the transaction holds the quest by now, so the lock finds every item.
async function lockAndRelocate<Saved>(
  lock: () => Promise<readonly string[] | "missing">,
  save: (locked: readonly string[]) => Promise<Saved | "unlocked">,
): Promise<Saved | "missing"> {
  async function attempt(): Promise<Saved | "missing" | "unlocked"> {
    const locked = await lock();
    if (locked === "missing") {
      return locked;
    }
    return await save(locked);
  }
  const saved = await attempt();
  if (saved !== "unlocked") {
    return saved;
  }
  const savedAgain = await attempt();
  if (savedAgain === "unlocked") {
    throw new Error("The items to move could not be locked");
  }
  return savedAgain;
}

// The condition that a list_items row is among those that lockRelocation
// locked.
function isLocked(locked: readonly string[]): SQL {
  const ids = `{${locked.join(",")}}`;
  return sql`list_items.id = any(${ids}::uuid[])`;
}

// The items that a relocation moves, for its part named moving, with what
// they are before it. They keep their order in the numbers they take.
function movingItems(condition: SQL): SQL {
  return sql`
    moving as (
      select
        id,
        position,
        task_number as number,
        ${CHECKED_OFF_NOW} as is_checked_off,
        row_number() over (order by position, id) as place
      from list_items
      where ${condition} and quest_id = (select id from open_quest)
    )
  `;
}

// The parts of one statement that moves the items in moving, with everything
// that belongs to them. The statement has these parts before them:
//
// - open_quest and destination, the quests that the items leave and go to
//   (openGrimoire);
// - moving (movingItems);
// - kind, one row whose is_task tells whether the items go to a Tasks
//   passage;
// - placed, with the id, list_id and position of each item to save, which can
//   include items that only make room.
//
// An item that becomes a task takes the next number of the destination, and
// one that becomes a tally loses its number, its repeat and its check-off:
// the check-off's event goes, and older ones stay in the quest. A task that
// changes quests takes a new number there, and its check-offs go with it.
// They keep their owner and times. Their calendar dates serve the moved
// task's streak, while fight replay uses where they were earned.
function relocatedItems({
  isChangingGrimoire,
}: {
  readonly isChangingGrimoire: boolean;
}): SQL {
  return sql`
    renumbered as (
      select moving.id, row_number() over (order by place) as place
      from moving cross join kind
      where is_task and (${isChangingGrimoire}::boolean or number is null)
    ),
    numbers as (
      update quests
      set next_task_number = next_task_number
        + (select count(*)::integer from renumbered)
      where id = (select id from destination)
        and exists (select from renumbered)
      returning next_task_number as next
    ),
    numbered as (
      select
        id,
        next - (count(*) over () - place + 1)::integer as number
      from renumbered cross join numbers
    ),
    taken_back as (
      delete from events
      where id in (
        select distinct on (source) id from events
        where quest_id = (select id from open_quest)
          and event = 'checking-off'
          and source in (
            select number::text from moving cross join kind
            where is_checked_off and number is not null and not is_task
          )
        order by source, gained_at desc, id desc
      )
    ),
    totals as (
      update tally_days
      set quest_id = (select id from destination)
      where ${isChangingGrimoire}::boolean
        and quest_id = (select id from open_quest)
        and list_item_id = any(array(select id from moving))
    ),
    history as (
      update events
      set
        quest_id = (select id from destination),
        source = numbered.number::text,
        earned_quest_id = case when events.earned_source is null
          then events.quest_id else events.earned_quest_id end,
        earned_source = coalesce(events.earned_source, events.source),
        check_off_day = coalesce(events.check_off_day, (
          select (events.gained_at at time zone time_zone)::date
          from users where id = (select user_id from open_quest)
        ))
      from moving join numbered on numbered.id = moving.id
      where ${isChangingGrimoire}::boolean
        and events.quest_id = (select id from open_quest)
        and events.event = 'checking-off'
        and events.source = moving.number::text
    ),
    item as (
      update list_items
      set
        list_id = placed.list_id,
        position = placed.position,
        quest_id = (select id from destination),
        task_number = case
          when moving.id is null then list_items.task_number
          when is_task then coalesce(numbered.number, moving.number)
        end,
        checked_off = checked_off and not is_converting,
        checked_off_on = case when not is_converting then checked_off_on end,
        recurring = recurring and not is_converting,
        moved_at = case
          when ${isChangingGrimoire}::boolean and moving.id is not null
          then now() else moved_at
        end
      from placed
        left join moving on moving.id = placed.id
        left join numbered on numbered.id = placed.id
        cross join kind
        cross join lateral (
          select moving.id is not null
            and (moving.number is not null) <> is_task as is_converting
        ) as conversion
      where list_items.id = placed.id
    )
  `;
}

// The quest that the items go to, for the part named destination.
function destinationGrimoire(
  user: UserId,
  { source, destination }: Pick<Relocation, "source" | "destination">,
): SQL {
  if (source === destination) {
    return sql`select id, user_id from open_quest`;
  }
  return openGrimoire(user, destination);
}

export {
  destinationGrimoire,
  isLocked,
  lockAndRelocate,
  lockRelocation,
  movingItems,
  relocatedItems,
};
