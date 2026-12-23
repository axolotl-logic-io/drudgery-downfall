// The locks a write takes before it reads or changes what a quest holds:
// the acting account, the quests in id order, and then the one passage or
// task it changes. Deleting an account takes its lock before its quests',
// so in this order the two never wait for each other. Each lock here is one
// statement.
//
// Only the locked rows are sure to be current: when another write made the
// statement wait, it sees the rest as it was before the wait. So a write
// reads anything else in a later statement, membership included, through a
// predicate from src/server/shared/db/owner-scope.ts. Removing a member
// takes the quest's lock, so what that statement finds holds until tx ends.
//
// The quest locks wait for each other, but not for the key shares that
// paragraph saves and foreign-key checks take. A tally's first total of a
// day takes one while it holds the tally, which a change here may be waiting
// for.
import { and, asc, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { WithSubqueryWithSelection } from "drizzle-orm/pg-core";
import type { z } from "zod";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import { TASK_RECORD } from "@/domain/features/passages/task-record.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { AccountLock } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  dateInTimeZone,
  TASK_COLUMNS,
} from "@/server/shared/db/grimoire-today.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface AccountsToLock {
  // The acting account's row alone, unless given.
  readonly accounts?: SQL | undefined;
  readonly strength?: AccountLock | undefined;
}

// The part of a lock that takes the accounts' rows and then the quests',
// and holds the quests that are open to user. Postgres runs it on its own,
// so whatever joins it is locked after it.
function lockedGrimoires(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
  {
    accounts = eq(users.id, user),
    strength = "key share",
  }: AccountsToLock = {},
): WithSubqueryWithSelection<typeof quests._.columns, "quest"> {
  // An array reads, and so locks, every account before the first quest.
  const locked = tx
    .select({ id: users.id })
    .from(users)
    .where(accounts)
    .orderBy(asc(users.id))
    .for(strength);
  return tx.$with("quest").as(
    tx
      .select()
      .from(quests)
      .where(
        and(
          inArray(quests.id, [...ids]),
          grimoireOpenTo(user),
          sql`${user}::uuid = any(array(${locked}))`,
        ),
      )
      .orderBy(asc(quests.id))
      .for("no key update"),
  );
}

// Locks the acting account and the quests. "missing" when one is gone or
// not open to user, or when one of active isn't Active.
async function lockGrimoires(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
  {
    active = [],
    strength,
  }: {
    readonly active?: readonly GrimoireId[];
    readonly strength?: AccountLock;
  } = {},
): Promise<"locked" | "missing"> {
  const quest = lockedGrimoires(tx, user, ids, { strength });
  const locked = await tx
    .with(quest)
    .select({ id: quest.id, status: quest.status })
    .from(quest);
  const statuses = new Map(locked.map(({ id, status }) => [id, status]));
  if (
    ids.every((id) => statuses.has(id)) &&
    active.every((id) => statuses.get(id) === "active")
  ) {
    return "locked";
  }
  return "missing";
}

interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
}

// Locks the acting account, the quest and the passage. Undefined when one
// is gone or the quest isn't open to user.
async function lockPassage(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
): Promise<{ readonly type: string; readonly status: string } | undefined> {
  const quest = lockedGrimoires(tx, user, [questId]);
  const [row] = await tx
    .with(quest)
    .select({ type: passages.type, status: quest.status })
    .from(quest)
    .innerJoin(passages, eq(passages.questId, quest.id))
    .where(eq(passages.id, listId))
    .for("no key update", { of: passages });
  return row;
}

// A task of a quest, by its row in one passage or by its number.
type TaskAddress =
  | (PassageAddress & { readonly id: TaskId })
  | { readonly questId: GrimoireId; readonly number: number };

interface LockedTask {
  // The task as it counts now.
  readonly task: z.infer<typeof TASK_RECORD>;
  readonly status: string;
  // The quest owner's, and the date there.
  readonly timeZone: string;
  readonly today: string;
}

function isAt(address: TaskAddress): SQL | undefined {
  if ("number" in address) {
    return eq(tasks.taskNumber, address.number);
  }
  return and(eq(tasks.id, address.id), eq(tasks.listId, address.listId));
}

// Locks the acting account and the quest owner's, who may share a check-off's
// healing, the quest and the task. Undefined when one of them is gone or the
// quest isn't open to user.
async function lockTask(
  tx: Transaction,
  user: UserId,
  address: TaskAddress,
  now?: Date,
): Promise<LockedTask | undefined> {
  const owner = tx
    .select({ id: quests.userId })
    .from(quests)
    .where(eq(quests.id, address.questId));
  const quest = lockedGrimoires(tx, user, [address.questId], {
    accounts: or(eq(users.id, user), inArray(users.id, owner)),
  });
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const [row] = await tx
    .with(quest)
    .select({
      task: TASK_COLUMNS,
      status: quest.status,
      timeZone: users.timeZone,
      today: sql<string>`${today}::text`,
    })
    .from(quest)
    .innerJoin(tasks, eq(tasks.questId, quest.id))
    .innerJoin(users, eq(users.id, quest.userId))
    .where(isAt(address))
    .for("update", { of: tasks });
  if (row === undefined) {
    return undefined;
  }
  return { ...row, task: TASK_RECORD.parse(row.task) };
}

export type { LockedTask, PassageAddress };
export { lockedGrimoires, lockGrimoires, lockPassage, lockTask };
