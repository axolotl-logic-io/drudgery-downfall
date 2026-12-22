// The tallies of a quest's tally lists, with their totals on the last
// TALLY_DAYS dates up to the quest's today (src/shared/constants/tallies.ts).
// The changes to them are in src/server/db/features/tallies/tally-writes.ts.

import { and, eq, gte, inArray, lte, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import { TASK_ID } from "@/domain/passages/task.ts";
import type { LocalDate } from "@/domain/streaks/streaks.ts";
import type { Tally, TallyDay, TallyGrimoire } from "@/domain/tallies/tally.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  keepGrimoireRead,
  keepReadToday,
  secondsToMidnight,
} from "@/server/db/shared/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/db/shared/grimoire-today.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { tallyDays } from "@/server/db/tables/tallies.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { addDays } from "@/shared/rules/streaks/streaks.ts";

interface TallyTotals {
  readonly days: readonly TallyDay[];
  readonly sum: string;
}

const NO_TOTALS: TallyTotals = { days: [], sum: "0" };

// Postgres's JSON for a tally's totals on the dates shown.
const TALLY_TOTAL_DAYS: z.ZodType<readonly TallyDay[]> = z.array(
  z.object({ date: z.string(), total: z.string() }),
);

// A tally's totals on the dates from first to last, and the sum of its
// totals over every date, for a query that reads its days.
function totalsColumns(
  first: SQL | LocalDate,
  last: SQL | LocalDate,
): { readonly days: SQL<unknown>; readonly sum: SQL<string> } {
  const { localDate, total } = tallyDays;
  const shown = and(gte(localDate, first), lte(localDate, last));
  // Each total is written as text, so its JSON keeps every digit.
  const day = sql`json_build_object('date', ${localDate}, 'total', ${total}::text)`;
  return {
    days: sql<unknown>`coalesce(json_agg(${day} order by ${localDate}) filter (where ${shown}), '[]')`,
    sum: sql<string>`coalesce(sum(${total}), 0)::text`,
  };
}

// The totals of each tally with any, by its id.
async function readTotals(
  user: UserId,
  ids: readonly string[],
  { first, last }: { readonly first: LocalDate; readonly last: LocalDate },
): Promise<ReadonlyMap<string, TallyTotals>> {
  const { listItemId } = tallyDays;
  const rows = await getDb()
    .select({ id: listItemId, ...totalsColumns(first, last) })
    .from(tallyDays)
    .where(and(inArray(listItemId, [...ids]), tallyDayOpenTo(user)))
    .groupBy(listItemId);
  return new Map(
    rows.map(({ id, days, sum }) => [
      id,
      { days: TALLY_TOTAL_DAYS.parse(days), sum },
    ]),
  );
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
  return await withAppErrors(
    "readGrimoireTallies",
    async (): Promise<TallyGrimoire | undefined> => {
      const db = getDb();
      const today = dateInTimeZone(
        databaseInstant(now),
        sql`${users.timeZone}`,
      );
      // One row for each tally, or a row without one when there are none.
      const rows = await db
        .select({
          name: quests.name,
          today: sql<string>`${today}::text`,
          secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
          tally: { id: tasks.id, listId: tasks.listId, text: tasks.text },
        })
        .from(quests)
        .innerJoin(users, eq(users.id, quests.userId))
        .leftJoin(
          passages,
          and(
            eq(passages.questId, quests.id),
            passageOpenTo(user),
            eq(passages.type, "tally"),
          ),
        )
        .leftJoin(
          tasks,
          and(
            eq(tasks.listId, passages.id),
            eq(tasks.questId, quests.id),
            taskOpenTo(user),
          ),
        )
        .where(and(eq(quests.id, questId), grimoireOpenTo(user)))
        .orderBy(passages.position, tasks.position, tasks.id);
      const [quest] = rows;
      if (quest === undefined) {
        keepGrimoireRead(user, questId);
        return undefined;
      }
      keepReadToday(user, [{ id: questId, secondsLeft: quest.secondsLeft }]);
      const found = rows.flatMap(({ tally }) => tally ?? []);
      let totals: ReadonlyMap<string, TallyTotals> = new Map();
      if (found.length > 0) {
        totals = await readTotals(
          user,
          found.map(({ id }) => id),
          { first: addDays(quest.today, 1 - TALLY_DAYS), last: quest.today },
        );
      }
      const tallies: Tally[] = found.map(({ id, listId, text }) => ({
        id: TASK_ID.parse(id),
        listId: PASSAGE_ID.parse(listId),
        text,
        ...(totals.get(id) ?? NO_TOTALS),
      }));
      return {
        quest: { id: questId, name: quest.name },
        today: quest.today,
        tallies,
      };
    },
  );
}

export { readGrimoireTallies, TALLY_TOTAL_DAYS, totalsColumns };
