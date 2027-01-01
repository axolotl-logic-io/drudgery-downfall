import { type SQL, sql } from "drizzle-orm";
import type { LabelId } from "@/domain/features/passages/label.ts";
import { LIST_PASSAGE_KIND } from "@/domain/features/passages/passage.ts";
import type { Aim, Schedule } from "@/domain/features/schedules/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { newCheckOff, openGoal } from "@/server/features/experience/check-off-parts.ts";
import { labelNamed } from "@/server/features/passages/label-writes.ts";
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
import { settleSkirmish, skirmishToHit } from "@/server/features/skirmishes/skirmish-hits.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { lockPassage, type PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { readStatement } from "@/server/shared/db/read-rows.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { weekdayList } from "@/server/shared/db/weekdays.ts";
import { FIRST_AIM, FIRST_DAYS } from "@/shared/constants/schedules.ts";

interface QuickAdd {
  readonly kind: "quick-add";
  readonly text: string;
  readonly schedule?: Schedule | undefined;
  readonly label?: string | null | undefined;
  readonly checkedOff?: boolean | undefined;
}

interface NewTask {
  readonly text: string;
  readonly hasText: SQL;
  readonly labelId: LabelId | null;
  readonly days: readonly number[];
  /** Only a habit has one. */
  readonly aim: Aim | undefined;
  readonly isNumbered: boolean;
  readonly isQuickAdd: boolean;
}

function insertedTask(
  user: UserId,
  { passageId }: PassageAddress,
  { text, hasText, labelId, days, aim, isNumbered, isQuickAdd }: NewTask,
  { isCheckedOff }: { readonly isCheckedOff: boolean },
): SQL {
  const isRecurring = aim !== undefined;
  const position = isQuickAdd
    ? sql`coalesce(min(position), 1) - 1`
    : sql`greatest(max(position), -1) + 1`;
  return sql`
    room as (
      select open_goal.id, (
        select ${dateInTimeZone(sql`now()`, sql`time_zone`)}
        from users where users.id = open_goal.user_id
      ) as today
      from open_goal
      where not exists (select from tasks where ${hasText})
    ),
    number as (
      update goals
      set next_task_number = next_task_number + 1
      where id = (select id from room) and ${isNumbered}::boolean
      returning next_task_number - 1 as value
    ),
    new_task as (
      insert into tasks (
        goal_id, passage_id, label_id, text, task_number, position,
        days, recurring, aim_times, cadence, recurring_since, checked_off, checked_off_on
      )
      select
        id,
        ${passageId},
        ${labelId}::uuid,
        ${text},
        (select value from number),
        (
          select ${position} from tasks
          where passage_id = ${passageId} and goal_id = room.id
        ),
        ${weekdayList(days)},
        ${isRecurring},
        ${(aim ?? FIRST_AIM).times},
        ${(aim ?? FIRST_AIM).cadence},
        case when ${isRecurring}::boolean then now() end,
        ${isCheckedOff},
        case when ${isCheckedOff}::boolean then today end
      from room
      returning id, goal_id, ${SAVED_ROW} as saved
    ),
    adding as (
      insert into events (user_id, event, goal_id, source)
      select ${user}::uuid, 'adding', goal_id, id::text from new_task
    )
  `;
}

async function insertCheckedOff(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  task: NewTask,
): Promise<SavedChange | "missing"> {
  const { goalId, passageId } = target;
  const skirmish = await skirmishToHit(tx, user, {
    damageTo: (monster) => checkOffDamage(monster, task.aim?.cadence),
  });
  const [row] = await readStatement(
    tx,
    { version: sql`version`.mapWith(passages.version) },
    (columns) => sql`
    with open_goal as (
      ${openGoal(user, goalId)}
        and not exists (select from tasks where ${task.hasText})
    ),
    ${insertedTask(user, target, task, { isCheckedOff: true })},
    ${newCheckOff(user, {
      source: sql`(select value::text from number)`,
      cadence: task.aim?.cadence,
      skirmish,
    })},
    passage as (
      update passages
      set version = version + 2
      where id = ${passageId} and goal_id = (select goal_id from new_task)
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
  if (row === undefined) {
    return "missing";
  }
  return { ...row, affected: await settleSkirmish(tx, skirmish) };
}

async function addTask(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"add"> | QuickAdd,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const isQuickAdd = change.kind === "quick-add";
  const { text } = change;
  const passage = await lockPassage(tx, user, target);
  const type = LIST_PASSAGE_KIND.safeParse(passage?.type).data;
  if (passage === undefined || type === undefined) {
    return "missing";
  }
  const isHabit = type === "habit";
  if (change.schedule?.aim !== undefined && !isHabit) {
    return "invalid";
  }
  if ((isHabit || isQuickAdd) && passage.status !== "active") {
    return "inactive";
  }
  const labelId = await labelNamed(tx, target.goalId, change.label ?? null);
  const hasText = hasTextIn({ ...target, labelId }, [text]);
  const task = {
    text,
    hasText,
    labelId,
    days: change.schedule?.days ?? FIRST_DAYS[type],
    aim: isHabit ? (change.schedule?.aim ?? FIRST_AIM) : undefined,
    isNumbered: type !== "tally",
    isQuickAdd,
  };
  const isCheckedOff = task.isNumbered && isQuickAdd && change.checkedOff === true;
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
