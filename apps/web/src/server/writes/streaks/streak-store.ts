// Marks a quest's recurring task done or not for a period, for its streaks
// (src/shared/rules/streaks/streaks.ts). The history and tasks Home reads
// are in src/server/reads/streaks/streak-reads.ts.
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import { TASK_ID } from "@/domain/passages/task.ts";
import type { MarkChange } from "@/domain/streaks/streaks.ts";
import { lockAccountForWrite } from "@/server/infrastructure/db/account-write-lock.ts";
import { inTransaction } from "@/server/infrastructure/db/client.ts";
import {
  databaseInstant,
  databaseNow,
} from "@/server/infrastructure/db/database-clock.ts";
import { lockPassageGrimoires } from "@/server/infrastructure/db/grimoire-write-lock.ts";
import { taskOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { events } from "@/server/infrastructure/db/tables/events.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { recordCheckOff } from "@/server/writes/experience/experience-store.ts";
import { changeWithin } from "@/server/writes/passages/task-store.ts";
import { STREAK_TABLE_PERIODS } from "@/shared/constants/streaks.ts";
import {
  addPeriods,
  localDate,
  periodOf,
} from "@/shared/rules/streaks/streaks.ts";

// Mark the selected period by the quest owner's clock. The current period
// uses the ordinary check-off and its Undo. Earlier periods edit history.
// "unavailable" when the task can't be marked for the period: the task or its
// quest is gone or not open to user, the quest isn't active, or the period is
// outside the table Home shows.
async function markTaskPeriod(
  user: UserId,
  questId: GrimoireId,
  change: MarkChange,
  now?: Date,
): Promise<"saved" | "unavailable"> {
  const outcome = await withAppErrors("markTaskPeriod", () =>
    inTransaction(async (tx): Promise<"saved" | "unavailable"> => {
      if ((await lockAccountForWrite(tx, user)) === "missing") {
        return "unavailable";
      }
      const [quest] = await lockPassageGrimoires(tx, user, [questId]);
      if (quest?.status !== "active") {
        return "unavailable";
      }
      const [task] = await tx
        .select({
          id: tasks.id,
          listId: tasks.listId,
          createdAt: tasks.createdAt,
          cadence: tasks.cadence,
          timeZone: users.timeZone,
          today: sql<string>`(${databaseInstant(now)} at time zone ${users.timeZone})::date::text`,
        })
        .from(tasks)
        .innerJoin(quests, eq(quests.id, tasks.questId))
        .innerJoin(users, eq(users.id, quests.userId))
        .where(
          and(
            eq(tasks.questId, questId),
            eq(tasks.taskNumber, change.number),
            eq(tasks.recurring, true),
            taskOpenTo(user),
          ),
        )
        .for("update", { of: tasks });
      if (task === undefined) {
        return "unavailable";
      }
      const { cadence, timeZone, today } = task;
      const period = periodOf(change.date, cadence);
      const current = periodOf(today, cadence);
      if (period === current) {
        const version = await changeWithin(
          tx,
          user,
          { questId, listId: PASSAGE_ID.parse(task.listId) },
          {
            kind: "check",
            id: TASK_ID.parse(task.id),
            checkedOff: change.done,
          },
        );
        if (typeof version !== "number") {
          return "unavailable";
        }
        return "saved";
      }
      if (
        period > current ||
        period < addPeriods(today, cadence, 1 - STREAK_TABLE_PERIODS)
      ) {
        return "unavailable";
      }
      const ownerDate = sql`coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone ${timeZone})::date)`;
      const inPeriod = and(
        eq(events.questId, questId),
        eq(events.event, "checking-off"),
        eq(events.source, String(change.number)),
        gte(ownerDate, sql`${period}::date`),
        lt(ownerDate, sql`${addPeriods(period, cadence, 1)}::date`),
      );
      if (!change.done) {
        await tx.delete(events).where(inPeriod);
        return "saved";
      }
      const [already] = await tx
        .select({ id: events.id })
        .from(events)
        .where(inPeriod)
        .limit(1);
      // The period's first date, or the date the task was added when that
      // falls inside the period, so the check-off counts after it.
      const added = localDate(task.createdAt, timeZone);
      let date = period;
      if (periodOf(added, cadence) === period) {
        date = added;
      }
      if (already === undefined) {
        // Noon that day, well inside it in the owner's time zone.
        await recordCheckOff(
          tx,
          { user, questId },
          { source: String(change.number), cadence },
          {
            gainedAt: sql`(${date}::date + time '12:00') at time zone ${task.timeZone}`,
            recordedAt: now ?? (await databaseNow(tx)),
          },
        );
      }
      return "saved";
    }),
  );
  expireReads({ accounts: [user], quests: [questId] });
  return outcome;
}

export { markTaskPeriod };
