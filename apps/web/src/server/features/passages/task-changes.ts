// The changes to one of a passage's tasks, each with an Undo: editing,
// splitting and removing it. They start from the task that their caller locked.
// Adds are in src/server/features/passages/task-adds.ts, check-offs in
// src/server/features/passages/check-off-writes.ts, and moves in
// src/server/features/passages/task-moves.ts.
import { and, eq, type SQL, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  asStored,
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import {
  makeRoomAfter,
  NEXT_TASK,
} from "@/server/features/passages/task-places.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import type { LockedTask } from "@/server/shared/db/grimoire-write-lock.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

type RefusedChange = "missing" | "invalid-text" | "unchanged";
type ChangeOf<Kind extends TaskChange["kind"]> = Extract<
  TaskChange,
  { kind: Kind }
>;

// What to save so the row repeats as requested: null stops it repeating.
// Undefined when nothing was requested or the row already does.
function cadenceUpdate(
  row: LockedTask["task"],
  requested: Cadence | null | undefined,
): PgUpdateSetSource<typeof tasks> | undefined {
  if (requested === undefined) {
    return undefined;
  }
  const isRecurring = requested !== null;
  const cadence = requested ?? row.cadence;
  if (row.recurring === isRecurring && row.cadence === cadence) {
    return undefined;
  }
  const recurringSince: SQL | null = isRecurring ? sql`now()` : null;
  return { recurring: isRecurring, cadence, recurringSince };
}

async function editTask(
  tx: Transaction,
  user: UserId,
  { task, status }: LockedTask,
  change: ChangeOf<"edit">,
): Promise<RefusedChange | SavedChange> {
  // Only a task of a Tasks passage has a number and can repeat.
  if (
    change.cadence !== undefined &&
    (status !== "active" || task.taskNumber === null)
  ) {
    return "missing";
  }
  const text = TASK_TEXT.safeParse(change.text).data;
  if (text === undefined) {
    return "invalid-text";
  }
  const recurrence = cadenceUpdate(task, change.cadence);
  if (text === task.text && recurrence === undefined) {
    return "unchanged";
  }
  const edit = tx
    .update(tasks)
    .set({ text, ...recurrence })
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({
      saved: sql`jsonb_build_object('after', ${SAVED_ROW})`.as("saved"),
    });
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "edit", before: asStored(task) },
    parts: sql`task as ${edit}`,
  });
}

// Undo puts the task back before the one that follows it now, if any.
async function removeTask(
  tx: Transaction,
  user: UserId,
  { task }: LockedTask,
): Promise<RefusedChange | SavedChange> {
  const removal = tx
    .delete(tasks)
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({
      saved:
        sql`jsonb_strip_nulls(jsonb_build_object('neighbour', ${NEXT_TASK}))`.as(
          "saved",
        ),
    });
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "remove", before: asStored(task) },
    parts: sql`task as ${removal}`,
  });
}

// The task's text becomes the first of texts, and the rest become new tasks
// right after it. A new task takes the next task numbers and repeats as the
// first does, unchecked.
async function splitTask(
  tx: Transaction,
  user: UserId,
  { task }: LockedTask,
  { texts }: ChangeOf<"split">,
): Promise<RefusedChange | SavedChange> {
  const parts = TASK_TEXT.array().safeParse(texts).data;
  const [first, ...rest] = parts ?? [];
  if (first === undefined) {
    return "invalid-text";
  }
  const after = JSON.stringify({ ...asStored(task), text: first });
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "split", before: asStored(task) },
    parts: sql`
      ready as (
        select id, grimoire_id, passage_id, position from tasks
        where id = ${task.id} and grimoire_id = (select id from open_grimoire)
      ),
      moved as (${makeRoomAfter(first, rest.length)}),
      number as (
        update grimoires
        set next_task_number = next_task_number + ${rest.length}::integer
        where id = (select grimoire_id from ready)
          and ${task.taskNumber !== null}::boolean
        returning next_task_number - ${rest.length}::integer as first
      ),
      added as (
        insert into tasks (
          grimoire_id, passage_id, text, task_number, position, recurring, cadence
        )
        select
          ready.grimoire_id,
          ready.passage_id,
          part.text,
          (select first from number) + part.place::integer - 1,
          ready.position + part.place::integer,
          ${task.recurring},
          ${task.cadence}
        from ready cross join jsonb_array_elements_text(
          ${JSON.stringify(rest)}::jsonb
        ) with ordinality as part (text, place)
        returning id, grimoire_id, position, ${SAVED_ROW} as saved
      ),
      adding as (
        insert into events (user_id, event, grimoire_id, source)
        select ${user}::uuid, 'adding', grimoire_id, id::text from added
      ),
      task as (
        select jsonb_build_object(
          'after', ${after}::jsonb,
          'added', (select jsonb_agg(saved order by position) from added)
        ) as saved
        from ready
      )
    `,
  });
}

export type { ChangeOf, RefusedChange };
export { editTask, removeTask, splitTask };
