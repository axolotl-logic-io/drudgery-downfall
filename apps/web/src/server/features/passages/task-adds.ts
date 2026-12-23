// Adds of a list's items, each with an Undo, from the list and from Quick
// Add. Each locks the list, and then saves the item in one statement.
import { type SQL, sql } from "drizzle-orm";
import {
  LIST_PASSAGE_KIND,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  newCheckOff,
  openGrimoire,
} from "@/server/features/experience/check-off-parts.ts";
import {
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import type {
  ChangeOf,
  RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockPassage,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";

// A list item added from Quick Add. It goes above the others, and a task can
// start checked off.
interface QuickAdd {
  readonly kind: "quick-add";
  readonly text: string;
  readonly checkedOff?: boolean | undefined;
}

interface NewItem {
  readonly text: string;
  readonly cadence: Cadence | undefined;
  readonly isTask: boolean;
  readonly isQuickAdd: boolean;
}

// The parts that insert the item, with its event, at the end of the list, or
// at the top from Quick Add. A task takes the quest's next number. A
// repeating task goes only into a list where no item has its text. This
// compares texts as hasSameText does: the collation gives every letter's
// lower case, which the database's own does not.
function insertedItem(
  user: UserId,
  { listId }: PassageAddress,
  { text, cadence, isTask, isQuickAdd }: NewItem,
  { isCheckedOff }: { readonly isCheckedOff: boolean },
): SQL {
  const isRecurring = cadence !== undefined;
  let position = sql`greatest(max(position), -1) + 1`;
  if (isQuickAdd) {
    position = sql`coalesce(min(position), 1) - 1`;
  }
  return sql`
    room as (
      select open_quest.id, (
        select (now() at time zone time_zone)::date
        from users where users.id = open_quest.user_id
      ) as today
      from open_quest
      where not ${isRecurring}::boolean or not exists (
        select from list_items
        where list_id = ${listId} and quest_id = open_quest.id
          and lower(text collate "und-x-icu")
            = lower(${text}::text collate "und-x-icu")
      )
    ),
    number as (
      update quests
      set next_task_number = next_task_number + 1
      where id = (select id from room) and ${isTask}::boolean
      returning next_task_number - 1 as value
    ),
    item as (
      insert into list_items (
        quest_id, list_id, text, task_number, position,
        recurring, cadence, recurring_since, checked_off, checked_off_on
      )
      select
        id,
        ${listId},
        ${text},
        (select value from number),
        (
          select ${position} from list_items
          where list_id = ${listId} and quest_id = room.id
        ),
        ${isRecurring},
        ${cadence ?? "daily"},
        case when ${isRecurring}::boolean then now() end,
        ${isCheckedOff},
        case when ${isCheckedOff}::boolean then today end
      from room
      returning id, quest_id, ${SAVED_ROW} as saved
    ),
    adding as (
      insert into events (user_id, event, quest_id, source)
      select ${user}::uuid, 'adding', quest_id, id::text from item
    )
  `;
}

// Adds a task that is already checked off, in one statement. It leaves the
// changes of an add and then a check, so Undo reverses the check-off first,
// as it does for a manual check.
async function insertCheckedOff(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  item: NewItem,
): Promise<SavedChange | "missing"> {
  const { questId, listId } = target;
  const { rows } = await tx.execute<{ version: number }>(sql`
    with open_quest as (${openGrimoire(user, questId)}),
    ${insertedItem(user, target, item, { isCheckedOff: true })},
    ${newCheckOff(user, {
      source: sql`(select value::text from number)`,
      cadence: undefined,
    })},
    passage as (
      update lists
      set version = version + 2
      where id = ${listId} and quest_id = (select quest_id from item)
      returning id, version
    ),
    added as (
      select
        saved || '{"checkedOff": false, "checkedOffOn": null}' as unchecked,
        saved
      from item
    ),
    changes as (
      insert into list_changes (list_id, version, inverse)
      select id, version - 1,
        jsonb_build_object('kind', 'add', 'after', unchecked)
      from passage cross join added
      union all
      select id, version, jsonb_build_object(
        'kind', 'check',
        'before', unchecked,
        'after', added.saved,
        'checkOffAfter', saved_check_off.saved
      )
      from passage cross join added cross join saved_check_off
    )
    select version from passage
  `);
  return rows[0] ?? "missing";
}

async function addTask(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"add"> | QuickAdd,
): Promise<RefusedChange | SavedChange> {
  const isQuickAdd = change.kind === "quick-add";
  let cadence: Cadence | undefined;
  if (!isQuickAdd) {
    ({ cadence } = change);
  }
  const passage = await lockPassage(tx, user, target);
  // A Zotero List passage's references are read-only.
  const type = LIST_PASSAGE_KIND.safeParse(passage?.type).data;
  const isRecurring = cadence !== undefined;
  if (
    type === undefined ||
    (isRecurring && type !== "task") ||
    ((isRecurring || isQuickAdd) && passage?.status !== "active")
  ) {
    return "missing";
  }
  const text = TASK_TEXT.safeParse(change.text).data;
  if (text === undefined) {
    return "invalid-text";
  }
  const item = { text, cadence, isTask: type === "task", isQuickAdd };
  if (item.isTask && isQuickAdd && change.checkedOff === true) {
    return await insertCheckedOff(tx, user, target, item);
  }
  return await saveTaskChange(tx, user, target, {
    inverse: { kind: "add" },
    parts: sql`
      ${insertedItem(user, target, item, { isCheckedOff: false })},
      task as (select jsonb_build_object('after', saved) as saved from item)
    `,
  });
}

export type { QuickAdd };
export { addTask };
