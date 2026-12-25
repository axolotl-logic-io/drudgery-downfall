// Adds of a passage's tasks, each with an Undo, from the passage, Home and Quick
// Add. Each locks the passage, and then saves the task in one statement, unless a
// task there has its text.
import { type SQL, sql } from "drizzle-orm";
import { LIST_PASSAGE_KIND } from "@/domain/features/passages/passage.ts";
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
import {
  type ChangeOf,
  type DuplicateTask,
  findDuplicate,
  hasTextIn,
  type RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import {
  lockPassage,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { readStatement } from "@/server/shared/db/read-rows.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

// A task added from Quick Add. It goes above the others, and in a task passage
// it can start checked off.
interface QuickAdd {
  readonly kind: "quick-add";
  readonly text: string;
  readonly checkedOff?: boolean | undefined;
}

interface NewTask {
  readonly text: string;
  // Whether a tasks row keeps the new task out (hasTextIn).
  readonly hasText: SQL;
  readonly cadence: Cadence | undefined;
  readonly isTask: boolean;
  readonly isQuickAdd: boolean;
}

// The parts that insert the task, with its event, at the end of the passage, or
// at the top from Quick Add. In a task passage it takes the grimoire's next
// number.
function insertedTask(
  user: UserId,
  { passageId }: PassageAddress,
  { text, hasText, cadence, isTask, isQuickAdd }: NewTask,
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
      where not exists (select from tasks where ${hasText})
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
// as it does for a manual check. The check-off takes its grimoire from
// open_grimoire, so a task with the same text leaves that empty.
async function insertCheckedOff(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  task: NewTask,
): Promise<SavedChange | "missing"> {
  const { grimoireId, passageId } = target;
  const [row] = await readStatement(
    tx,
    { version: sql`version`.mapWith(passages.version) },
    (columns) => sql`
    with open_grimoire as (
      ${openGrimoire(user, grimoireId)}
        and not exists (select from tasks where ${task.hasText})
    ),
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
    select ${columns} from passage
  `,
  );
  return row ?? "missing";
}

async function addTask(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"add"> | QuickAdd,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const isQuickAdd = change.kind === "quick-add";
  let cadence: Cadence | undefined;
  if (!isQuickAdd) {
    ({ cadence } = change);
  }
  const passage = await lockPassage(tx, user, target);
  // A Zotero List passage's references are read-only.
  const type = LIST_PASSAGE_KIND.safeParse(passage?.type).data;
  const isRecurring = cadence !== undefined;
  if (passage === undefined || type === undefined) {
    return "missing";
  }
  if (isRecurring && type !== "task") {
    return "invalid";
  }
  if ((isRecurring || isQuickAdd) && passage.status !== "active") {
    return "inactive";
  }
  const { text } = change;
  const hasText = hasTextIn(target.passageId, [text]);
  const task = { text, hasText, cadence, isTask: type === "task", isQuickAdd };
  const isCheckedOff = task.isTask && isQuickAdd && change.checkedOff === true;
  const saved = isCheckedOff
    ? await insertCheckedOff(tx, user, target, task)
    : await saveTaskChange(tx, user, target, {
        inverse: { kind: "add" },
        parts: sql`
          ${insertedTask(user, target, task, { isCheckedOff })},
          task as (
            select jsonb_build_object('after', saved) as saved from new_task
          )
        `,
      });
  if (typeof saved === "string") {
    return (await findDuplicate(tx, user, hasText)) ?? saved;
  }
  return saved;
}

export type { QuickAdd };
export { addTask };
