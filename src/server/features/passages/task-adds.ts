// Adds of a passage's tasks, each with an Undo, from the passage and from Quick
// Add. Each locks the passage, and then saves the task in one statement.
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
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import {
  lockPassage,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";

// A task added from Quick Add. It goes above the others, and in a task passage
// it can start checked off.
interface QuickAdd {
  readonly kind: "quick-add";
  readonly text: string;
  readonly checkedOff?: boolean | undefined;
}

interface NewTask {
  readonly text: string;
  readonly cadence: Cadence | undefined;
  readonly isTask: boolean;
  readonly isQuickAdd: boolean;
}

// The parts that insert the task, with its event, at the end of the passage, or
// at the top from Quick Add. In a task passage it takes the grimoire's next
// number. A repeating task goes only into a passage where no task has its text.
// This compares texts as hasSameText does: the collation gives every letter's
// lower case, which the database's own does not.
function insertedTask(
  user: UserId,
  { passageId }: PassageAddress,
  { text, cadence, isTask, isQuickAdd }: NewTask,
  { isCheckedOff }: { readonly isCheckedOff: boolean },
): SQL {
  const isRecurring = cadence !== undefined;
  const position = isQuickAdd
    ? sql`coalesce(min(position), 1) - 1`
    : sql`greatest(max(position), -1) + 1`;
  return sql`
    room as (
      select open_grimoire.id, (
        select ${dateInTimeZone(sql`now()`, sql`time_zone`)}
        from users where users.id = open_grimoire.user_id
      ) as today
      from open_grimoire
      where not ${isRecurring}::boolean or not exists (
        select from tasks
        where passage_id = ${passageId} and grimoire_id = open_grimoire.id
          and lower(text collate "und-x-icu")
            = lower(${text}::text collate "und-x-icu")
      )
    ),
    number as (
      update grimoires
      set next_task_number = next_task_number + 1
      where id = (select id from room) and ${isTask}::boolean
      returning next_task_number - 1 as value
    ),
    new_task as (
      insert into tasks (
        grimoire_id, passage_id, text, task_number, position,
        recurring, cadence, recurring_since, checked_off, checked_off_on
      )
      select
        id,
        ${passageId},
        ${text},
        (select value from number),
        (
          select ${position} from tasks
          where passage_id = ${passageId} and grimoire_id = room.id
        ),
        ${isRecurring},
        ${cadence ?? "daily"},
        case when ${isRecurring}::boolean then now() end,
        ${isCheckedOff},
        case when ${isCheckedOff}::boolean then today end
      from room
      returning id, grimoire_id, ${SAVED_ROW} as saved
    ),
    adding as (
      insert into events (user_id, event, grimoire_id, source)
      select ${user}::uuid, 'adding', grimoire_id, id::text from new_task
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
  task: NewTask,
): Promise<SavedChange | "missing"> {
  const { grimoireId, passageId } = target;
  const { rows } = await tx.execute<{ version: number }>(sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    ${insertedTask(user, target, task, { isCheckedOff: true })},
    ${newCheckOff(user, {
      source: sql`(select value::text from number)`,
      cadence: undefined,
    })},
    passage as (
      update passages
      set version = version + 2
      where id = ${passageId} and grimoire_id = (select grimoire_id from new_task)
      returning id, version
    ),
    added as (
      select
        saved || '{"checkedOff": false, "checkedOffOn": null}' as unchecked,
        saved
      from new_task
    ),
    changes as (
      insert into passage_changes (passage_id, version, inverse)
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
  const task = { text, cadence, isTask: type === "task", isQuickAdd };
  if (task.isTask && isQuickAdd && change.checkedOff === true) {
    return await insertCheckedOff(tx, user, target, task);
  }
  return await saveTaskChange(tx, user, target, {
    inverse: { kind: "add" },
    parts: sql`
      ${insertedTask(user, target, task, { isCheckedOff: false })},
      task as (select jsonb_build_object('after', saved) as saved from new_task)
    `,
  });
}

export type { QuickAdd };
export { addTask };
