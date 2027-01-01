import { and, eq, type SQL, sql } from "drizzle-orm";
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { openGoal } from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { CHECKED_OFF_NOW, checkOffDay, GOAL_TODAY } from "@/server/shared/db/goal-today.ts";
import { lockedGoals, peopleOf } from "@/server/shared/db/goal-write-lock.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { weekdayList } from "@/server/shared/db/weekdays.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

interface Relocation {
  readonly source: GoalId;
  readonly destination: GoalId;
  readonly tasks: SQL;
}

async function lockRelocation(
  tx: Transaction,
  user: UserId,
  { source, destination, tasks: moving }: Relocation,
  { needsActive }: { readonly needsActive: boolean },
): Promise<"locked" | "missing" | "inactive"> {
  const goal = lockedGoals(tx, user, [source, destination]);
  const locked = await tx.with(goal).select({ id: goal.id, status: goal.status }).from(goal);
  const statuses = new Map(locked.map(({ id, status }) => [id, status]));
  if (!(statuses.has(source) && statuses.has(destination))) {
    return "missing";
  }
  if (needsActive && statuses.get(destination) !== "active") {
    return "inactive";
  }
  const isMoving = and(eq(tasks.goalId, source), moving);
  const numbers = sql`select ${tasks.taskNumber}::text from ${tasks} where ${isMoving}`;
  const [found] = await tx
    .select({
      fighters: unsavedFighters(peopleOf([source, destination], numbers)),
    })
    .from(tasks)
    .where(isMoving)
    .limit(1);
  if (found !== undefined) {
    await saveEndedFights(tx, found.fighters);
  }
  return "locked";
}

function movingTasks(condition: SQL): SQL {
  return sql`
    moving as (
      select
        id,
        position,
        task_number as number,
        recurring as is_habit_now,
        ${CHECKED_OFF_NOW} as is_checked_off,
        row_number() over (order by position, id) as place
      from tasks
      where ${condition} and goal_id = (select id from open_goal)
    )
  `;
}

/**
 * Puts tasks in another collection, or in another goal. The target has the
 * collection's ID and type. Habits and tasks have a number and check-offs,
 * which tallies don't have, so a task that becomes a tally starts again.
 */
function relocatedTasks({
  isChangingGoal,
  labelId,
  placed,
}: {
  readonly isChangingGoal: boolean;
  readonly labelId: LabelId | null;
  readonly placed: SQL;
}): SQL {
  return sql`
    kind as (
      select type <> 'tally' as is_numbered, type = 'habit' as is_habit from target
    ),
    placed as (${placed}),
    renumbered as (
      select moving.id, row_number() over (order by place) as place
      from moving cross join kind
      where is_numbered and (${isChangingGoal}::boolean or number is null)
    ),
    numbers as (
      update goals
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
        where goal_id = (select id from open_goal)
          and event = 'checking-off'
          and source in (
            select number::text from moving cross join kind
            where is_checked_off and number is not null and not is_numbered
          )
        order by source, gained_at desc, id desc
      )
    ),
    totals as (
      update tally_days
      set goal_id = (select id from destination)
      where ${isChangingGoal}::boolean
        and goal_id = (select id from open_goal)
        and task_id = any(array(select id from moving))
    ),
    history as (
      update events
      set
        goal_id = (select id from destination),
        source = numbered.number::text,
        earned_goal_id = case when events.earned_source is null
          then events.goal_id else events.earned_goal_id end,
        earned_source = coalesce(events.earned_source, events.source),
        check_off_day = (
          select ${checkOffDay(sql`time_zone`)}
          from users where id = (select user_id from open_goal)
        )
      from moving join numbered on numbered.id = moving.id
      where ${isChangingGoal}::boolean
        and events.goal_id = (select id from open_goal)
        and events.event = 'checking-off'
        and events.source = moving.number::text
    ),
    task as (
      update tasks
      set
        passage_id = placed.passage_id,
        position = placed.position,
        goal_id = (select id from destination),
        label_id = case when is_moving then ${labelId}::uuid else label_id end,
        task_number = case
          when not is_moving then tasks.task_number
          when is_numbered then coalesce(numbered.number, moving.number)
        end,
        checked_off = case
          when is_restarting then false
          when is_finishing then is_checked_off
          else checked_off
        end,
        checked_off_on = case
          when is_restarting or (is_finishing and not is_checked_off) then null
          when is_finishing then ${GOAL_TODAY}
          else checked_off_on
        end,
        -- A tally can have no days, but a task without any would be hidden.
        days = case
          when is_restarting and is_numbered and days = '{}'
            then ${weekdayList(EVERY_DAY)}
          else days
        end,
        recurring = case when is_moving then is_habit else recurring end,
        recurring_since = case
          when not is_moving or (is_habit and recurring) then recurring_since
          when is_habit then now()
        end,
        moved_at = case
          when ${isChangingGoal}::boolean and is_moving then now() else moved_at
        end
      from placed
        left join moving on moving.id = placed.id
        left join numbered on numbered.id = placed.id
        cross join kind
        cross join lateral (
          select
            moving.id is not null as is_moving,
            moving.id is not null
              and (moving.number is not null) <> is_numbered as is_restarting,
            -- A habit whose aim is met becomes a task that is done.
            moving.id is not null and moving.is_habit_now
              and not is_habit as is_finishing
        ) as conversion
      where tasks.id = placed.id
    )
  `;
}

function destinationGoal(
  user: UserId,
  { source, destination }: Pick<Relocation, "source" | "destination">,
): SQL {
  if (source === destination) {
    return sql`select id, user_id from open_goal`;
  }
  return openGoal(user, destination);
}

export { destinationGoal, lockRelocation, movingTasks, relocatedTasks };
