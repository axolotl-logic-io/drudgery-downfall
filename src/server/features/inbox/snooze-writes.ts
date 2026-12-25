// Snoozes a task, which hides it from the user's own Inbox until the
// next midnight in its grimoire. It writes the user's snoozes alone, so the
// task, its streak and everyone else's Inbox stay as they were.
import { and, eq, sql } from "drizzle-orm";
import type {
  InboxTaskAddress,
  SnoozeChange,
} from "@/domain/features/inbox/inbox-task.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireOwnRead, expireReads } from "@/server/shared/db/read-cache.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { taskSnoozes } from "@/server/shared/db/tables/task-snoozes.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type SnoozeResult = "saved" | "unavailable";

// Holds the task until tx finishes, so it can't be deleted before the snooze is
// saved, and answers its id and the date in its grimoire. Only the user's
// snoozes change, so this waits for no change to the grimoire, and none waits
// for it. Undefined when the task can't be snoozed.
async function snoozableTask(
  tx: Transaction,
  user: UserId,
  { grimoireId, number }: InboxTaskAddress,
  now?: Date,
): Promise<{ readonly id: TaskId; readonly today: string } | undefined> {
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const [task] = await tx
    .select({ id: tasks.id, today: sql<string>`${today}::text` })
    .from(tasks)
    .innerJoin(grimoires, eq(grimoires.id, tasks.grimoireId))
    .innerJoin(users, eq(users.id, grimoires.userId))
    .where(
      and(
        eq(tasks.grimoireId, grimoireId),
        eq(tasks.taskNumber, number),
        eq(grimoires.status, "active"),
        grimoireOpenTo(user),
      ),
    )
    .for("key share", { of: tasks });
  return task;
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: SnoozeChange,
  now?: Date,
): Promise<SnoozeResult> {
  if (change.kind === "unsnooze-all") {
    await tx.delete(taskSnoozes).where(eq(taskSnoozes.userId, user));
    return "saved";
  }
  const task = await snoozableTask(tx, user, change, now);
  if (task === undefined) {
    return "unavailable";
  }
  const { today: snoozedOn } = task;
  if (change.snoozed) {
    await tx
      .insert(taskSnoozes)
      .values({ userId: user, taskId: task.id, snoozedOn })
      .onConflictDoUpdate({
        target: [taskSnoozes.userId, taskSnoozes.taskId],
        set: { snoozedOn },
      });
  } else {
    await tx
      .delete(taskSnoozes)
      .where(
        and(eq(taskSnoozes.userId, user), eq(taskSnoozes.taskId, task.id)),
      );
  }
  return "saved";
}

// "unavailable" when the task can't be snoozed: it or its grimoire is gone or
// not open to user, or the grimoire isn't Active.
async function changeSnoozes(
  user: UserId,
  change: SnoozeChange,
  now?: Date,
): Promise<SnoozeResult> {
  const result = await writeTransaction("changeSnoozes", (tx) =>
    changeWithin(tx, user, change, now),
  );
  if (result === "saved") {
    expireOwnRead(user, "snoozes");
  } else {
    // The page is out of date, so its reads expire to show what is there now.
    expireReads({ accounts: [user] });
  }
  return result;
}

export { changeSnoozes };
