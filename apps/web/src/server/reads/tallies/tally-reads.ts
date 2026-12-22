// The tallies of a quest's tally lists, with their totals on the last
// TALLY_DAYS dates up to the quest's today (src/shared/constants/tallies.ts).
// The changes to them are in src/server/writes/tallies/tally-store.ts.

import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import { TASK_ID } from "@/domain/passages/task.ts";
import type { LocalDate } from "@/domain/streaks/streaks.ts";
import type { Tally, TallyDay, TallyGrimoire } from "@/domain/tallies/tally.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import { keepGrimoireReadToday } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/infrastructure/db/grimoire-today.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { tallyDays } from "@/server/infrastructure/db/tables/tallies.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { addDays } from "@/shared/rules/streaks/streaks.ts";

// Each tally's totals on the dates from first to last, by its id.
async function readDays(
  user: UserId,
  ids: readonly string[],
  { first, last }: { readonly first: LocalDate; readonly last: LocalDate },
): Promise<ReadonlyMap<string, TallyDay[]>> {
  const rows = await getDb()
    .select({
      id: tallyDays.listItemId,
      date: tallyDays.localDate,
      total: tallyDays.total,
    })
    .from(tallyDays)
    .where(
      and(
        inArray(tallyDays.listItemId, [...ids]),
        tallyDayOpenTo(user),
        gte(tallyDays.localDate, first),
        lte(tallyDays.localDate, last),
      ),
    )
    .orderBy(asc(tallyDays.localDate));
  const found = new Map<string, TallyDay[]>();
  for (const { id, date, total } of rows) {
    found.set(id, [...(found.get(id) ?? []), { date, total }]);
  }
  return found;
}

// The sum of each tally's totals over every date, by its id.
async function readSums(
  user: UserId,
  ids: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const rows = await getDb()
    .select({
      id: tallyDays.listItemId,
      sum: sql<string>`sum(${tallyDays.total})::text`,
    })
    .from(tallyDays)
    .where(and(inArray(tallyDays.listItemId, [...ids]), tallyDayOpenTo(user)))
    .groupBy(tallyDays.listItemId);
  return new Map(rows.map(({ id, sum }) => [id, sum]));
}

// The quest's tallies, in list order across its tally lists, with their
// totals on the last TALLY_DAYS dates up to the quest's today, or
// undefined when the quest isn't open to user.
async function readGrimoireTallies(
  user: UserId,
  questId: GrimoireId,
  now?: Date,
): Promise<TallyGrimoire | undefined> {
  "use cache";
  await keepGrimoireReadToday(user, questId);
  return await withAppErrors(
    "readQuestTallies",
    async (): Promise<TallyGrimoire | undefined> => {
      const db = getDb();
      const today = dateInTimeZone(
        databaseInstant(now),
        sql`${users.timeZone}`,
      );
      const [quest] = await db
        .select({
          name: quests.name,
          today: sql<string>`${today}::text`,
        })
        .from(quests)
        .innerJoin(users, eq(users.id, quests.userId))
        .where(and(eq(quests.id, questId), grimoireOpenTo(user)));
      if (quest === undefined) {
        return undefined;
      }
      const rows = await db
        .select({
          id: tasks.id,
          listId: tasks.listId,
          text: tasks.text,
        })
        .from(tasks)
        .innerJoin(passages, eq(passages.id, tasks.listId))
        .where(
          and(
            eq(tasks.questId, questId),
            taskOpenTo(user),
            passageOpenTo(user),
            eq(passages.type, "tally"),
          ),
        )
        .orderBy(passages.position, tasks.position, tasks.id);
      const ids = rows.map(({ id }) => id);
      let days: ReadonlyMap<string, TallyDay[]> = new Map();
      let sums: ReadonlyMap<string, string> = new Map();
      if (ids.length > 0) {
        [days, sums] = await Promise.all([
          readDays(user, ids, {
            first: addDays(quest.today, 1 - TALLY_DAYS),
            last: quest.today,
          }),
          readSums(user, ids),
        ]);
      }
      const tallies: Tally[] = rows.map(({ id, listId, text }) => ({
        id: TASK_ID.parse(id),
        listId: PASSAGE_ID.parse(listId),
        text,
        days: days.get(id) ?? [],
        sum: sums.get(id) ?? "0",
      }));
      return {
        quest: { id: questId, name: quest.name },
        today: quest.today,
        tallies,
      };
    },
  );
}

export { readGrimoireTallies };
