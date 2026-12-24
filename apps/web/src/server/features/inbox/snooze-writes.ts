// Snoozes a recurring task, which hides it from the user's own Inbox until the
// next midnight in its grimoire. It writes the user's snoozes alone, so the
// task, its streak and everyone else's Inbox stay as they were.
import { and, eq } from "drizzle-orm";
import type { SnoozeChange } from "@/domain/features/inbox/inbox-task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockTask } from "@/server/shared/db/grimoire-write-lock.ts";
import { expireOwnRead, expireReads } from "@/server/shared/db/read-cache.ts";
import { taskSnoozes } from "@/server/shared/db/tables/task-snoozes.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type SnoozeResult = "saved" | "unavailable";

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
  const locked = await lockTask(tx, user, change, now);
  if (locked?.status !== "active" || !locked.task.recurring) {
    return "unavailable";
  }
  const { task, today: snoozedOn } = locked;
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
// not open to user, the grimoire isn't Active, or the task no longer repeats.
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
