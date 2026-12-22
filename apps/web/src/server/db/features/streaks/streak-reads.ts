// Each Active quest's check-off history and recurring tasks, for Home's table
// of streaks across quests. The check-off that writes them is in
// src/server/db/features/streaks/streak-writes.ts.

import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { StreakGrimoire } from "@/domain/streaks/streak-grimoire.ts";
import type { TaskHistory, TrackedTask } from "@/domain/streaks/streaks.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  keepReadToday,
  secondsToMidnight,
} from "@/server/db/shared/grimoire-read-cache.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/db/shared/grimoire-today.ts";
import {
  checkOffInGrimoireOpenTo,
  grimoireOpenTo,
  passageOpenTo,
  taskOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { events } from "@/server/db/tables/events.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { HISTORY_DAYS } from "@/shared/constants/streaks.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// The dates each task of the quests was checked off on, by quest and in its
// owner's time zone, over the history's days up to the instant now.
async function readCheckOffs(
  user: UserId,
  questIds: readonly GrimoireId[],
  now: Date,
): Promise<ReadonlyMap<string, TaskHistory["checkOffs"]>> {
  const rows = await getDb()
    .selectDistinct({
      questId: quests.id,
      source: events.source,
      date: sql<string>`coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone ${users.timeZone})::date)::text`,
    })
    .from(events)
    .innerJoin(quests, eq(quests.id, events.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .where(
      and(
        inArray(events.questId, [...questIds]),
        checkOffInGrimoireOpenTo(user),
        gte(
          events.gainedAt,
          sql`${databaseInstant(now)} - make_interval(days => ${HISTORY_DAYS + 1})`,
        ),
      ),
    );
  const found = new Map<string, Map<number, string[]>>();
  for (const { questId, source, date } of rows) {
    const number = Number(source);
    if (!Number.isInteger(number)) {
      continue;
    }
    const dates = found.get(questId) ?? new Map<number, string[]>();
    dates.set(number, [...(dates.get(number) ?? []), date]);
    found.set(questId, dates);
  }
  return new Map(
    [...found].map(([questId, dates]) => [
      questId,
      [...dates].map(([number, each]) => ({ number, dates: each.toSorted() })),
    ]),
  );
}

// Every Active quest open to the user that has a recurring task, oldest
// first, with its recurring tasks, in list order across its task lists and
// each done or not, and its check-off history now, by the database's clock.
// The same query gives every quest open to the user, which the read is kept
// by, so the first recurring task in any of them expires it.
async function readStreakGrimoires(
  user: UserId,
  at?: Date,
): Promise<readonly StreakGrimoire[]> {
  "use cache";
  return await withAppErrors("readStreakGrimoires", async () => {
    const instant = databaseInstant(at);
    const today = dateInTimeZone(instant, sql`${users.timeZone}`);
    // One row for each recurring task in an Active quest, and one for each
    // other quest, without a task.
    const rows = await getDb()
      .select({
        id: quests.id,
        name: quests.name,
        timeZone: users.timeZone,
        today: sql<string>`${today}::text`,
        now: sql`${instant}`.mapWith(quests.createdAt),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
        done: checkedOffOnDate(today).mapWith(Boolean),
        task: {
          number: tasks.taskNumber,
          text: tasks.text,
          cadence: tasks.cadence,
          createdAt: tasks.createdAt,
        },
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .leftJoin(
        tasks,
        and(
          eq(tasks.questId, quests.id),
          eq(quests.status, "active"),
          eq(tasks.recurring, true),
          taskOpenTo(user),
        ),
      )
      .leftJoin(
        passages,
        and(eq(passages.id, tasks.listId), passageOpenTo(user)),
      )
      .where(grimoireOpenTo(user))
      .orderBy(
        quests.createdAt,
        quests.id,
        passages.position,
        tasks.position,
        tasks.id,
      );
    keepReadToday(user, rows);
    const found = new Map<
      GrimoireId,
      Omit<(typeof rows)[number], "task"> & { readonly tasks: TrackedTask[] }
    >();
    for (const { task, ...row } of rows) {
      const questId = parseGrimoireId(row.id);
      if (questId === undefined || task === null || task.number === null) {
        continue;
      }
      const { number, ...tracked } = task;
      const quest = found.get(questId) ?? { ...row, tasks: [] };
      quest.tasks.push({ ...tracked, number, done: row.done });
      found.set(questId, quest);
    }
    const [first] = found.values();
    if (first === undefined) {
      return [];
    }
    const checkOffs = await readCheckOffs(user, [...found.keys()], first.now);
    return Array.from(
      found,
      ([id, { name, timeZone, today: date, tasks: recurring }]) => ({
        quest: { id, name },
        history: { today: date, timeZone, checkOffs: checkOffs.get(id) ?? [] },
        tasks: recurring,
      }),
    );
  });
}

export { readStreakGrimoires };
