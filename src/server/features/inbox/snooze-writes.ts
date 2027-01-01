import { and, eq, type SQL, sql } from "drizzle-orm";
import type { SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo, passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passageSnoozes } from "@/server/shared/db/tables/passage-snoozes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { taskSnoozes } from "@/server/shared/db/tables/task-snoozes.ts";
import { users } from "@/server/shared/db/tables/users.ts";

type SnoozeOf<Kind extends SnoozeChange["kind"]> = Extract<SnoozeChange, { kind: Kind }>;

function goalDate(now?: Date): SQL<string> {
  return sql`${dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`)}::text`;
}

/** Today for the task's goal, if the user can snooze the task. */
async function taskToday(
  tx: Transaction,
  user: UserId,
  { goalId, id }: SnoozeOf<"snooze">,
  now?: Date,
): Promise<LocalDate | undefined> {
  const [task] = await tx
    .select({ today: goalDate(now) })
    .from(tasks)
    .innerJoin(goals, eq(goals.id, tasks.goalId))
    .innerJoin(users, eq(users.id, goals.userId))
    .where(and(eq(tasks.id, id), eq(tasks.goalId, goalId), isActiveFor(user), goalOpenTo(user)))
    .for("key share", { of: tasks });
  return task?.today;
}

async function passageToday(
  tx: Transaction,
  user: UserId,
  { goalId, id }: SnoozeOf<"snooze-passage">,
  now?: Date,
): Promise<LocalDate | undefined> {
  const [passage] = await tx
    .select({ today: goalDate(now) })
    .from(passages)
    .innerJoin(goals, eq(goals.id, passages.goalId))
    .innerJoin(users, eq(users.id, goals.userId))
    .where(
      and(eq(passages.id, id), eq(passages.goalId, goalId), isActiveFor(user), passageOpenTo(user)),
    )
    .for("key share", { of: passages });
  return passage?.today;
}

async function snoozeTask(
  tx: Transaction,
  userId: UserId,
  change: SnoozeOf<"snooze">,
  now?: Date,
): Promise<WriteResult> {
  const { id: taskId, snoozed } = change;
  const snoozedOn = await taskToday(tx, userId, change, now);
  if (snoozedOn === undefined) {
    return { kind: "missing" };
  }
  if (snoozed) {
    await tx
      .insert(taskSnoozes)
      .values({ userId, taskId, snoozedOn })
      .onConflictDoUpdate({
        target: [taskSnoozes.userId, taskSnoozes.taskId],
        set: { snoozedOn },
      });
  } else {
    await tx
      .delete(taskSnoozes)
      .where(and(eq(taskSnoozes.userId, userId), eq(taskSnoozes.taskId, taskId)));
  }
  return { kind: "saved" };
}

async function snoozePassage(
  tx: Transaction,
  userId: UserId,
  change: SnoozeOf<"snooze-passage">,
  now?: Date,
): Promise<WriteResult> {
  const { id: passageId, snoozed } = change;
  const snoozedOn = await passageToday(tx, userId, change, now);
  if (snoozedOn === undefined) {
    return { kind: "missing" };
  }
  if (snoozed) {
    await tx
      .insert(passageSnoozes)
      .values({ userId, passageId, snoozedOn })
      .onConflictDoUpdate({
        target: [passageSnoozes.userId, passageSnoozes.passageId],
        set: { snoozedOn },
      });
  } else {
    await tx
      .delete(passageSnoozes)
      .where(and(eq(passageSnoozes.userId, userId), eq(passageSnoozes.passageId, passageId)));
  }
  return { kind: "saved" };
}

async function endSnoozes(tx: Transaction, user: UserId): Promise<WriteResult> {
  const endedTasks = tx
    .$with("ended_tasks")
    .as(
      tx
        .delete(taskSnoozes)
        .where(eq(taskSnoozes.userId, user))
        .returning({ id: taskSnoozes.taskId }),
    );
  await tx.with(endedTasks).delete(passageSnoozes).where(eq(passageSnoozes.userId, user));
  return { kind: "saved" };
}

function changeSnoozes(user: UserId, change: SnoozeChange, now?: Date): Promise<WriteResult> {
  return saveChange({ name: "changeSnoozes", user, changed: "snoozes" }, (tx) => {
    if (change.kind === "unsnooze-all") {
      return endSnoozes(tx, user);
    }
    return change.kind === "snooze"
      ? snoozeTask(tx, user, change, now)
      : snoozePassage(tx, user, change, now);
  });
}

export { changeSnoozes };
