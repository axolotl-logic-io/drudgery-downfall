import { and, eq, inArray, notInArray, type SQL, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { labelNamed } from "@/server/features/passages/label-writes.ts";
import {
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import { makeRoomAfter, NEXT_TASK } from "@/server/features/passages/task-places.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/goal-today.ts";
import type { LockedTask, PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { weekdayList } from "@/server/shared/db/weekdays.ts";

type RefusedChange = "missing" | "inactive" | "invalid" | "equal-parts" | "unchanged";

interface DuplicateTask {
  readonly kind: "duplicate";
  readonly text: string;
  readonly checkedOff: boolean;
}

type ChangeOf<Kind extends TaskChange["kind"]> = Extract<TaskChange, { kind: Kind }>;

/** The same text can be in a collection twice, under different labels. */
function hasTextIn(
  {
    passageId,
    labelId,
  }: Pick<PassageAddress, "passageId"> & { readonly labelId: LabelId | SQL | null },
  texts: readonly (string | SQL)[],
  replaced: readonly TaskId[] = [],
): SQL {
  return sql`${and(
    eq(tasks.passageId, passageId),
    sql`${tasks.labelId} is not distinct from ${labelId}`,
    notInArray(tasks.id, [...replaced]),
    inArray(
      sql`lower(${tasks.text} collate "und-x-icu")`,
      texts.map((text) => sql`lower(${text}::text collate "und-x-icu")`),
    ),
  )}`;
}

async function findDuplicate(
  tx: Transaction,
  user: UserId,
  hasText: SQL,
): Promise<DuplicateTask | undefined> {
  const [same] = await tx
    .select({ text: tasks.text, checkedOff: CHECKED_OFF_NOW })
    .from(tasks)
    .where(and(hasText, taskOpenTo(user)))
    .orderBy(tasks.position, tasks.id)
    .limit(1);
  return same && { kind: "duplicate", ...same };
}

/** A habit is only watched for its new schedule from now on. */
function scheduleUpdate(
  task: LockedTask["task"],
  requested: Schedule | undefined,
): PgUpdateSetSource<typeof tasks> | undefined {
  if (requested === undefined) {
    return undefined;
  }
  const { days, aim = { times: task.aimTimes, cadence: task.cadence } } = requested;
  const isSame =
    task.aimTimes === aim.times && task.cadence === aim.cadence && task.days.join() === days.join();
  if (isSame) {
    return undefined;
  }
  return {
    days: [...days],
    aimTimes: aim.times,
    cadence: aim.cadence,
    scheduledSince: sql`now()`,
  };
}

async function editTask(
  tx: Transaction,
  user: UserId,
  { task, status, fighters }: LockedTask,
  change: ChangeOf<"edit">,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const { schedule } = change;
  if (schedule?.aim !== undefined && !task.recurring) {
    return "invalid";
  }
  const { text } = change;
  const rescheduled = scheduleUpdate(task, schedule);
  const isRewatched = rescheduled !== undefined && task.recurring;
  if (isRewatched && status !== "active") {
    return "inactive";
  }
  const labelId =
    change.label === undefined ? task.labelId : await labelNamed(tx, task.goalId, change.label);
  const isInPlace = text === task.text && labelId === task.labelId;
  if (isInPlace && rescheduled === undefined) {
    return "unchanged";
  }
  const hasText = isInPlace ? sql`false` : hasTextIn({ ...task, labelId }, [text], [task.id]);
  if (isRewatched) {
    await saveEndedFights(tx, fighters);
  }
  const edit = tx
    .update(tasks)
    .set({ text, labelId, ...rescheduled })
    .where(
      and(
        eq(tasks.id, task.id),
        taskOpenTo(user),
        sql`not exists (select from tasks where ${hasText})`,
      ),
    )
    .returning({
      saved: sql`jsonb_build_object('after', ${SAVED_ROW})`.as("saved"),
    });
  const saved = await saveTaskChange(tx, user, task, {
    inverse: { kind: "edit", before: task },
    parts: sql`task as ${edit}`,
  });
  if (saved === "unchanged") {
    return (await findDuplicate(tx, user, hasText)) ?? saved;
  }
  return saved;
}

async function removeTask(
  tx: Transaction,
  user: UserId,
  { task, fighters }: LockedTask,
): Promise<RefusedChange | SavedChange> {
  await saveEndedFights(tx, fighters);
  const removal = tx
    .delete(tasks)
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({
      saved: sql`jsonb_strip_nulls(jsonb_build_object('neighbour', ${NEXT_TASK}))`.as("saved"),
    });
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "remove", before: task },
    parts: sql`task as ${removal}`,
  });
}

async function splitTask(
  tx: Transaction,
  user: UserId,
  { task }: LockedTask,
  { texts }: ChangeOf<"split">,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const [first, ...rest] = texts;
  if (first === undefined) {
    return "invalid";
  }
  const different = new Set(texts.map((text) => text.toLocaleLowerCase()));
  if (different.size < texts.length) {
    return "equal-parts";
  }
  const hasText = hasTextIn(task, texts, [task.id]);
  const after = JSON.stringify({ ...task, text: first });
  const saved = await saveTaskChange(tx, user, task, {
    inverse: { kind: "split", before: task },
    parts: sql`
      ready as (
        select id, goal_id, passage_id, label_id, position from tasks
        where id = ${task.id} and goal_id = (select id from open_goal)
          and not exists (select from tasks where ${hasText})
      ),
      moved as (${makeRoomAfter(first, rest.length)}),
      number as (
        update goals
        set next_task_number = next_task_number + ${rest.length}::integer
        where id = (select goal_id from ready)
          and ${task.taskNumber !== null}::boolean
        returning next_task_number - ${rest.length}::integer as first
      ),
      added as (
        insert into tasks (
          goal_id, passage_id, label_id, text, task_number, position,
          days, recurring, aim_times, cadence, recurring_since
        )
        select
          ready.goal_id,
          ready.passage_id,
          ready.label_id,
          part.text,
          (select first from number) + part.place::integer - 1,
          ready.position + part.place::integer,
          ${weekdayList(task.days)},
          ${task.recurring},
          ${task.aimTimes},
          ${task.cadence},
          case when ${task.recurring}::boolean then now() end
        from ready cross join jsonb_array_elements_text(
          ${JSON.stringify(rest)}::jsonb
        ) with ordinality as part (text, place)
        returning id, goal_id, position, ${SAVED_ROW} as saved
      ),
      adding as (
        insert into events (user_id, event, goal_id, source)
        select ${user}::uuid, 'adding', goal_id, id::text from added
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
  if (saved === "unchanged") {
    return (await findDuplicate(tx, user, hasText)) ?? saved;
  }
  return saved;
}

export type { ChangeOf, DuplicateTask, RefusedChange };
export { editTask, findDuplicate, hasTextIn, removeTask, splitTask };
