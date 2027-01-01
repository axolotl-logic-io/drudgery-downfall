import { and, count, eq, isNull, notInArray, type SQL, sql } from "drizzle-orm";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { goalPostponements } from "@/server/shared/db/tables/goal-postponements.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";

/** How many active goals the person has besides these. */
function activeGoalsBesides(tx: Transaction, user: UserId, ids: readonly GoalId[]): SQL<number> {
  const active = tx
    .select({ active: count() })
    .from(goals)
    .where(and(goalOpenTo(user), isActiveFor(user), notInArray(goals.id, [...ids])));
  return sql`(${active})`.mapWith(Number);
}

/**
 * Starts a goal, unless the person already has the most active goals. The
 * caller holds the account's lock at "no key update" or above.
 */
async function insertGoalWithinLimit(
  tx: Transaction,
  goal: {
    readonly id: GoalId;
    readonly userId: UserId;
    readonly name: string;
    readonly motivation: string;
    readonly nextTaskNumber: number;
  },
): Promise<boolean> {
  const { id, userId, name, motivation, nextTaskNumber } = goal;
  const { rows } = await tx.execute<Record<string, unknown>>(sql`
    insert into ${goals} (id, user_id, name, starting_context, next_task_number)
    select ${id}::uuid, ${userId}::uuid, ${name}, ${motivation}, ${nextTaskNumber}::integer
    where ${activeGoalsBesides(tx, userId, [id])} < ${ACTIVE_GOALS_MAX}
    on conflict (id) do nothing
    returning id
  `);
  return rows.length === 1;
}

/**
 * Whether the person can have `added` active goals besides their others. The
 * caller holds the account's lock at "no key update" or above, so that two
 * requests can't both take the last place.
 */
async function hasRoomForGoals(
  tx: Transaction,
  user: UserId,
  ids: readonly GoalId[],
  added: number,
): Promise<boolean> {
  const [row] = await tx
    .select({ active: activeGoalsBesides(tx, user, ids) })
    .from(users)
    .where(eq(users.id, user));
  return row !== undefined && row.active + added <= ACTIVE_GOALS_MAX;
}

async function postponeGoal(tx: Transaction, user: UserId, goalId: GoalId): Promise<void> {
  await tx.insert(goalPostponements).values({ goalId, userId: user }).onConflictDoNothing();
}

async function endPostponement(tx: Transaction, user: UserId, goalId: GoalId): Promise<void> {
  await tx
    .update(goalPostponements)
    .set({ endedAt: sql`clock_timestamp()` })
    .where(
      and(
        eq(goalPostponements.goalId, goalId),
        eq(goalPostponements.userId, user),
        isNull(goalPostponements.endedAt),
      ),
    );
}

/**
 * Postpones a goal for each of its people, among `whose`, who now has more
 * active goals than the limit. It doesn't lock their accounts. If someone
 * starts another goal at the same moment, the review page asks them to choose.
 */
async function postponeBeyondLimit(tx: Transaction, goalId: GoalId, whose: SQL): Promise<void> {
  const person = sql`people.user_id`;
  const others = sql`(
    select count(*) from ${goals}
    where ${isActiveFor(person)} and (
      ${goals.userId} = ${person}
      or exists (
        select from goal_members
        where goal_members.goal_id = ${goals.id} and goal_members.user_id = ${person}
      )
    )
  )`;
  await tx.execute(sql`
    insert into goal_postponements (goal_id, user_id)
    select ${goalId}::uuid, people.user_id
    from (
      select user_id from goals where id = ${goalId}
      union
      select user_id from goal_members where goal_id = ${goalId}
    ) as people
    where ${whose} and ${others} > ${ACTIVE_GOALS_MAX}
    on conflict do nothing
  `);
}

export {
  endPostponement,
  hasRoomForGoals,
  insertGoalWithinLimit,
  postponeBeyondLimit,
  postponeGoal,
};
