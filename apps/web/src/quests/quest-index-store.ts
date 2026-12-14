// Each grimoire open to the user, with its passage count, open tasks and last activity.
import { and, desc, eq, not, sql } from "drizzle-orm";
import {
  eventOwnedBy,
  listItemOpenTo,
  listOpenTo,
  questOpenTo,
} from "@/accounts/owner-scope.ts";
import { getDb } from "@/db/client.ts";
import { databaseNow } from "@/db/database-clock.ts";
import { keepRead } from "@/db/read-cache.ts";
import { events } from "@/db/tables/events.ts";
import { listItems, lists } from "@/db/tables/lists.ts";
import { quests } from "@/db/tables/quests.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import type { UserId } from "@/ids.ts";
import { CHECKED_OFF_NOW } from "@/lists/quest-today.ts";
import { keepQuestsReadToday } from "@/quests/quest-reads.ts";
import { SHARING_COLUMNS } from "@/quests/quest-sharing.ts";
import { QUEST_COLUMNS, type Quest, toQuests } from "@/quests/store.ts";

interface QuestEntry {
  readonly quest: Quest;
  // The newest of the quest's start, a spell added, or the user's own
  // activity in the quest.
  readonly lastActive: Date;
  // Its tasks not checked off now, in its task lists.
  readonly openTasks: number;
  readonly listCount: number;
}

// The outer quest of a correlated subquery, written in full so the
// subquery refers to it.
const OUTER_QUEST = sql.raw(`"quests"."id"`);

// Keep the Library activity clock for one minute.
const COUNTED_TO_SECONDS = 60;

// Every quest open to the user, newest activity first.
async function readQuestEntries(user: UserId): Promise<readonly QuestEntry[]> {
  "use cache";
  await keepQuestsReadToday(user);
  return await withAppErrors("readQuestEntries", async () => {
    const db = getDb();
    const spellAdded = db
      .select({ time: sql`max(${listItems.createdAt})` })
      .from(listItems)
      .where(
        and(sql`${listItems.questId} = ${OUTER_QUEST}`, listItemOpenTo(user)),
      );
    const event = db
      .select({ time: sql`max(${events.gainedAt})` })
      .from(events)
      .where(and(sql`${events.questId} = ${OUTER_QUEST}`, eventOwnedBy(user)));
    const open = db
      .select({ count: sql`count(*)` })
      .from(listItems)
      .innerJoin(lists, eq(lists.id, listItems.listId))
      .where(
        and(
          sql`${listItems.questId} = ${OUTER_QUEST}`,
          listItemOpenTo(user),
          listOpenTo(user),
          eq(lists.type, "task"),
          not(CHECKED_OFF_NOW),
        ),
      );
    const listCount = db
      .select({ count: sql`count(*)` })
      .from(lists)
      .where(and(sql`${lists.questId} = ${OUTER_QUEST}`, listOpenTo(user)));
    const lastActive = sql`greatest(${quests.createdAt}, (${spellAdded}), (${event}))`;
    const rows = await db
      .select({
        ...QUEST_COLUMNS,
        ...SHARING_COLUMNS,
        lastActive: lastActive.mapWith(quests.createdAt),
        openTasks: sql`(${open})`.mapWith(Number),
        listCount: sql`(${listCount})`.mapWith(Number),
      })
      .from(quests)
      .where(questOpenTo(user))
      .orderBy(desc(lastActive), desc(quests.id));
    const read = toQuests(user, rows);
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
          listCount: row.listCount,
        },
      ];
    });
  });
}

// Use the same clock as the stored activity timestamps.
async function readLibraryTime(user: UserId): Promise<Date> {
  "use cache";
  keepRead(user, [], COUNTED_TO_SECONDS);
  return await databaseNow();
}

export type { QuestEntry };
export { readLibraryTime, readQuestEntries };
