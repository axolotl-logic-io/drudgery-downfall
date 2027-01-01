import { and, asc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { WithSubqueryWithSelection } from "drizzle-orm/pg-core";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  type AccountLock,
  isInFight,
  unsavedFighters,
} from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { goalStatusFor } from "@/server/shared/db/goal-status-for.ts";
import { dateInTimeZone, TASK_COLUMNS } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo, isInShownList, isShownKind } from "@/server/shared/db/owner-scope.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const LOCKED_FIELDS = {
  id: goals.id,
  userId: goals.userId,
  createdAt: goals.createdAt,
  nextTaskNumber: goals.nextTaskNumber,
} as const;

function lockedFields(user: UserId): typeof LOCKED_FIELDS & {
  readonly status: SQL.Aliased<GoalStatus>;
} {
  return { ...LOCKED_FIELDS, status: goalStatusFor(user).as("status") };
}

function lockedGoals(
  tx: Transaction,
  user: UserId,
  ids: readonly GoalId[],
  strength: AccountLock = "key share",
): WithSubqueryWithSelection<ReturnType<typeof lockedFields>, "goal"> {
  // The array makes Postgres lock the account before the first goal.
  const locked = tx.select({ id: users.id }).from(users).where(eq(users.id, user)).for(strength);
  return tx.$with("goal").as(
    tx
      .select(lockedFields(user))
      .from(goals)
      .where(
        and(
          inArray(goals.id, [...ids]),
          goalOpenTo(user),
          sql`${user}::uuid = any(array(${locked}))`,
        ),
      )
      .orderBy(asc(goals.id))
      .for("no key update"),
  );
}

function peopleOf(ids: readonly GoalId[], source: SQL = sql`select null`): SQL {
  return sql`
    select user_id from goals where id in ${[...ids]}
    union all
    select user_id from goal_members where goal_id in ${[...ids]}
    union all
    select unnest(user_id || array(
      select user_id from shared_healing where event_id = events.id
    ))
    from events
    where goal_id in ${[...ids]}
      and event = 'checking-off' and source = any(array(${source}))
  `;
}

async function lockGoals(
  tx: Transaction,
  user: UserId,
  ids: readonly GoalId[],
  {
    active = [],
    strength,
  }: {
    readonly active?: readonly GoalId[];
    readonly strength?: AccountLock;
  } = {},
): Promise<readonly UserId[] | undefined> {
  const goal = lockedGoals(tx, user, ids, strength);
  const locked = await tx
    .with(goal)
    .select({
      id: goal.id,
      status: goal.status,
      fighters: unsavedFighters(peopleOf(ids)),
    })
    .from(goal);
  const statuses = new Map(locked.map(({ id, status }) => [id, status]));
  if (ids.every((id) => statuses.has(id)) && active.every((id) => statuses.get(id) === "active")) {
    return locked[0]?.fighters ?? [];
  }
  return undefined;
}

interface PassageAddress {
  readonly goalId: GoalId;
  readonly passageId: PassageId;
}

interface LockedPassage {
  readonly type: (typeof passages.$inferSelect)["type"];
  readonly status: GoalStatus;
  readonly fighters: readonly UserId[];
}

async function lockPassage(
  tx: Transaction,
  user: UserId,
  { goalId, passageId }: PassageAddress,
): Promise<LockedPassage | undefined> {
  const goal = lockedGoals(tx, user, [goalId]);
  const [row] = await tx
    .with(goal)
    .select({
      type: passages.type,
      status: goal.status,
      fighters: unsavedFighters(peopleOf([goalId])),
    })
    .from(goal)
    .innerJoin(passages, eq(passages.goalId, goal.id))
    .where(and(eq(passages.id, passageId), isShownKind()))
    .for("no key update", { of: passages });
  return row;
}

type TaskAddress =
  (PassageAddress & { readonly id: TaskId }) | { readonly goalId: GoalId; readonly number: number };

interface LockedTask {
  readonly task: typeof tasks.$inferSelect;
  readonly status: GoalStatus;
  readonly timeZone: string;
  readonly today: LocalDate;
  readonly fighters: readonly UserId[];
  /** Whether the user who changes the task is in a fight. */
  readonly isInFight: boolean;
}

function isAt(address: TaskAddress): SQL | undefined {
  if ("number" in address) {
    return eq(tasks.taskNumber, address.number);
  }
  return and(eq(tasks.id, address.id), eq(tasks.passageId, address.passageId));
}

async function lockTask(
  tx: Transaction,
  user: UserId,
  address: TaskAddress,
  now?: Date,
): Promise<LockedTask | undefined> {
  const goal = lockedGoals(tx, user, [address.goalId]);
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const [row] = await tx
    .with(goal)
    .select({
      task: TASK_COLUMNS,
      status: goal.status,
      timeZone: users.timeZone,
      today: sql<string>`${today}::text`,
      fighters: unsavedFighters(peopleOf([address.goalId], sql`select ${tasks.taskNumber}::text`)),
      isInFight: isInFight(user),
    })
    .from(goal)
    .innerJoin(tasks, eq(tasks.goalId, goal.id))
    .innerJoin(users, eq(users.id, goal.userId))
    .where(and(isAt(address), isInShownList()))
    .for("update", { of: tasks });
  return row;
}

export type { LockedTask, PassageAddress };
export { lockedGoals, lockGoals, lockPassage, lockTask, peopleOf };
