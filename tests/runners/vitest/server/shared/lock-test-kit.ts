import { and, eq, sql } from "drizzle-orm";
import { vi } from "vitest";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { getDb, inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const LOCK_DEADLINE_MS = 10_000;

async function waitForWriters(blocker: number, count: number): Promise<void> {
  await vi.waitFor(
    async () => {
      const { rows } = await getDb().execute<Record<string, unknown>>(sql`
        with recursive waiting (pid) as (
          select ${blocker}::integer
          union
          select activity.pid
          from pg_stat_activity as activity
          join waiting on waiting.pid = any(pg_blocking_pids(activity.pid))
        )
        select pid from waiting where pid <> ${blocker}::integer
      `);
      if (rows.length < count) {
        throw new Error("A write never waited for the lock");
      }
    },
    { timeout: LOCK_DEADLINE_MS },
  );
}

async function writeWhileHeld(
  hold: (tx: Transaction, startWrites: () => Promise<void>) => Promise<unknown>,
  ...writes: readonly (() => Promise<unknown>)[]
): Promise<PromiseSettledResult<unknown>[]> {
  const started: Promise<unknown>[] = [];
  await inTransaction(async (tx) => {
    await tx.execute(sql`set local statement_timeout = '10s'`);
    const { rows } = await tx.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`);
    const pid = rows[0]?.pid ?? 0;
    async function startWrites(): Promise<void> {
      const write = writes[started.length];
      if (write === undefined) {
        return;
      }
      started.push(write());
      await waitForWriters(pid, started.length);
      await startWrites();
    }
    await hold(tx, startWrites);
  });
  return await Promise.allSettled(started);
}

function inTurn(
  lock: (tx: Transaction) => Promise<unknown>,
  ...writes: readonly (() => Promise<unknown>)[]
): Promise<PromiseSettledResult<unknown>[]> {
  return writeWhileHeld(
    async (tx, startWrites) => {
      await lock(tx);
      await startWrites();
    },
    ...writes,
  );
}

interface LockOptions {
  readonly noWait?: true;
}

function lockAccount(tx: Transaction, user: UserId): Promise<unknown> {
  return tx.select().from(users).where(eq(users.id, user)).for("update").execute();
}

function lockGoal(tx: Transaction, goalId: GoalId, options: LockOptions = {}): Promise<unknown> {
  return tx.select().from(goals).where(eq(goals.id, goalId)).for("update", options).execute();
}

function writeOnceRemoved(
  member: UserId,
  goalId: GoalId,
  write: () => Promise<unknown>,
): Promise<PromiseSettledResult<unknown>[]> {
  return writeWhileHeld(async (tx, startWrites) => {
    await lockGoal(tx, goalId);
    await startWrites();
    await tx
      .delete(goalMembers)
      .where(and(eq(goalMembers.goalId, goalId), eq(goalMembers.userId, member)));
  }, write);
}

export { inTurn, lockAccount, lockGoal, writeOnceRemoved, writeWhileHeld };
