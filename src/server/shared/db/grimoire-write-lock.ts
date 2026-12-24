// The locks a write takes before it reads or changes what a grimoire holds:
// the acting account, the grimoires in id order, and then the one passage or
// task it changes. Deleting an account takes its lock before its grimoires', so
// in this order the two never wait for each other. Each lock here is one
// statement.
//
// Only the locked rows are sure to be current: when another write made the
// statement wait, it sees the rest as it was before the wait. So a write reads
// anything else in a later statement, membership included, through a predicate
// from src/server/shared/db/owner-scope.ts. Removing a member takes the
// grimoire's lock, so what that statement finds holds until tx ends.
//
// The grimoire locks wait for each other, but not for the key shares that
// paragraph saves and foreign-key checks take. A tally's first total of a day
// takes one while it holds the tally, which a change here may be waiting for.
import { and, asc, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { WithSubqueryWithSelection } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { AccountLock } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  dateInTimeZone,
  TASK_COLUMNS,
} from "@/server/shared/db/grimoire-today.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface AccountsToLock {
  // The acting account's row alone, unless given.
  readonly accounts?: SQL | undefined;
  readonly strength?: AccountLock | undefined;
}

// The part of a lock that takes the accounts' rows and then the grimoires', and
// holds the grimoires that are open to user. Postgres runs it on its own, so
// whatever joins it is locked after it.
function lockedGrimoires(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
  {
    accounts = eq(users.id, user),
    strength = "key share",
  }: AccountsToLock = {},
): WithSubqueryWithSelection<typeof grimoires._.columns, "grimoire"> {
  // An array reads, and so locks, every account before the first grimoire.
  const locked = tx
    .select({ id: users.id })
    .from(users)
    .where(accounts)
    .orderBy(asc(users.id))
    .for(strength);
  return tx.$with("grimoire").as(
    tx
      .select()
      .from(grimoires)
      .where(
        and(
          inArray(grimoires.id, [...ids]),
          grimoireOpenTo(user),
          sql`${user}::uuid = any(array(${locked}))`,
        ),
      )
      .orderBy(asc(grimoires.id))
      .for("no key update"),
  );
}

// Locks the acting account and the grimoires. "missing" when one is gone or not
// open to user, or when one of active isn't Active.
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
  const grimoire = lockedGrimoires(tx, user, ids, { strength });
  const locked = await tx
    .with(grimoire)
    .select({ id: grimoire.id, status: grimoire.status })
    .from(grimoire);
  const statuses = new Map(locked.map(({ id, status }) => [id, status]));
  if (
    ids.every((id) => statuses.has(id)) &&
    active.every((id) => statuses.get(id) === "active")
  ) {
    return "locked";
  }
  return "missing";
}

type GrimoireStatus = (typeof grimoires.$inferSelect)["status"];

interface PassageAddress {
  readonly grimoireId: GrimoireId;
  readonly passageId: PassageId;
}

interface LockedPassage {
  readonly type: (typeof passages.$inferSelect)["type"];
  readonly status: GrimoireStatus;
}

// Locks the acting account, the grimoire and the passage. Undefined when one is
// gone or the grimoire isn't open to user.
async function lockPassage(
  tx: Transaction,
  user: UserId,
  { grimoireId, passageId }: PassageAddress,
): Promise<LockedPassage | undefined> {
  const grimoire = lockedGrimoires(tx, user, [grimoireId]);
  const [row] = await tx
    .with(grimoire)
    .select({ type: passages.type, status: grimoire.status })
    .from(grimoire)
    .innerJoin(passages, eq(passages.grimoireId, grimoire.id))
    .where(eq(passages.id, passageId))
    .for("no key update", { of: passages });
  return row;
}

// A task of a grimoire, by its row in one passage or by its number.
type TaskAddress =
  | (PassageAddress & { readonly id: TaskId })
  | { readonly grimoireId: GrimoireId; readonly number: number };

interface LockedTask {
  // The task as it counts now.
  readonly task: typeof tasks.$inferSelect;
  readonly status: GrimoireStatus;
  // The grimoire owner's, and the date there.
  readonly timeZone: string;
  readonly today: string;
}

function isAt(address: TaskAddress): SQL | undefined {
  if ("number" in address) {
    return eq(tasks.taskNumber, address.number);
  }
  return and(eq(tasks.id, address.id), eq(tasks.passageId, address.passageId));
}

// Locks the acting account and the grimoire owner's, who may share a
// check-off's healing, the grimoire and the task. Undefined when one of them is
// gone or the grimoire isn't open to user.
async function lockTask(
  tx: Transaction,
  user: UserId,
  address: TaskAddress,
  now?: Date,
): Promise<LockedTask | undefined> {
  const owner = tx
    .select({ id: grimoires.userId })
    .from(grimoires)
    .where(eq(grimoires.id, address.grimoireId));
  const grimoire = lockedGrimoires(tx, user, [address.grimoireId], {
    accounts: or(eq(users.id, user), inArray(users.id, owner)),
  });
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const [row] = await tx
    .with(grimoire)
    .select({
      task: TASK_COLUMNS,
      status: grimoire.status,
      timeZone: users.timeZone,
      today: sql<string>`${today}::text`,
    })
    .from(grimoire)
    .innerJoin(tasks, eq(tasks.grimoireId, grimoire.id))
    .innerJoin(users, eq(users.id, grimoire.userId))
    .where(isAt(address))
    .for("update", { of: tasks });
  return row;
}

export type { LockedTask, PassageAddress };
export { lockedGrimoires, lockGrimoires, lockPassage, lockTask };
