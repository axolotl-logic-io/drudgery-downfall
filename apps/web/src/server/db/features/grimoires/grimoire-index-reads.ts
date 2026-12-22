// Each grimoire open to the user, with its passage count, open tasks and last activity.
import { and, desc, eq, not, sql } from "drizzle-orm";
import type { GrimoireEntry } from "@/domain/grimoires/grimoire-entry.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  GRIMOIRE_COLUMNS,
  toGrimoires,
} from "@/server/db/features/grimoires/grimoire-reads.ts";
import { SHARING_COLUMNS } from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { getDb } from "@/server/db/shared/client.ts";
import {
  databaseInstant,
  databaseNow,
} from "@/server/db/shared/database-clock.ts";
import {
  keepReadToday,
  secondsToMidnight,
} from "@/server/db/shared/grimoire-read-cache.ts";
import { CHECKED_OFF_NOW } from "@/server/db/shared/grimoire-today.ts";
import {
  eventOwnedBy,
  grimoireOpenTo,
  passageOpenTo,
  taskOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { events } from "@/server/db/tables/events.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// The outer quest of a correlated subquery, written in full so the
// subquery refers to it.
const OUTER_GRIMOIRE = sql.raw(`"quests"."id"`);

// Keep the Grimoires page's activity clock for one minute.
const COUNTED_TO_SECONDS = 60;

// Every quest open to the user, newest activity first.
async function readGrimoireEntries(
  user: UserId,
): Promise<readonly GrimoireEntry[]> {
  "use cache";
  return await withAppErrors("readGrimoireEntries", async () => {
    const db = getDb();
    const taskAdded = db
      .select({ time: sql`max(${tasks.createdAt})` })
      .from(tasks)
      .where(and(sql`${tasks.questId} = ${OUTER_GRIMOIRE}`, taskOpenTo(user)));
    const event = db
      .select({ time: sql`max(${events.gainedAt})` })
      .from(events)
      .where(
        and(sql`${events.questId} = ${OUTER_GRIMOIRE}`, eventOwnedBy(user)),
      );
    const open = db
      .select({ count: sql`count(*)` })
      .from(tasks)
      .innerJoin(passages, eq(passages.id, tasks.listId))
      .where(
        and(
          sql`${tasks.questId} = ${OUTER_GRIMOIRE}`,
          taskOpenTo(user),
          passageOpenTo(user),
          eq(passages.type, "task"),
          not(CHECKED_OFF_NOW),
        ),
      );
    const passageCount = db
      .select({ count: sql`count(*)` })
      .from(passages)
      .where(
        and(sql`${passages.questId} = ${OUTER_GRIMOIRE}`, passageOpenTo(user)),
      );
    const lastActive = sql`greatest(${quests.createdAt}, (${taskAdded}), (${event}))`;
    const rows = await db
      .select({
        ...GRIMOIRE_COLUMNS,
        ...SHARING_COLUMNS,
        lastActive: lastActive.mapWith(quests.createdAt),
        openTasks: sql`(${open})`.mapWith(Number),
        passageCount: sql`(${passageCount})`.mapWith(Number),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .where(grimoireOpenTo(user))
      .orderBy(desc(lastActive), desc(quests.id));
    keepReadToday(user, rows);
    const read = toGrimoires(user, rows);
    return rows.flatMap((row) => {
      const quest = read.find(({ id }) => id === row.id);
      if (quest === undefined) {
        return [];
      }
      return [
        {
          quest,
          lastActive: row.lastActive,
          openTasks: row.openTasks,
          passageCount: row.passageCount,
        },
      ];
    });
  });
}

// Use the same clock as the stored activity timestamps.
async function readGrimoiresTime(user: UserId): Promise<Date> {
  "use cache";
  keepRead(user, [], COUNTED_TO_SECONDS);
  return await databaseNow();
}

export { readGrimoireEntries, readGrimoiresTime };
