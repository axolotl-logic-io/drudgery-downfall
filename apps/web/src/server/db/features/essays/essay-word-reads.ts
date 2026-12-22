import { eq, type SQL, sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { EssayToolsView } from "@/domain/essays/essay-words.ts";
import type { UserId } from "@/domain/ids.ts";
import { essayScope } from "@/server/db/features/essays/essay-scope.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  keepGrimoireRead,
  keepReadToday,
  secondsToMidnight,
} from "@/server/db/shared/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/db/shared/grimoire-today.ts";
import { essayWordChanges, outlineNodes } from "@/server/db/tables/essays.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { datesUpTo } from "@/shared/rules/streaks/streaks.ts";

const DELTA: SQL = sql`${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore}`;

// A removed section hides its descendants even though their own rows stay live.
const PARAGRAPH_COUNT: SQL<number> = sql`(
  with recursive active_nodes as (
    select id, kind
    from ${outlineNodes}
    where essay_id = ${passages.id} and parent_id is null and removal is null
    union all
    select child.id, child.kind
    from ${outlineNodes} as child
    inner join active_nodes on child.parent_id = active_nodes.id
    where child.essay_id = ${passages.id} and child.removal is null
  )
  select count(*)::int from active_nodes where kind = 'paragraph'
)`;

// The ledger is the source of both the word count and its day totals. Fold
// earlier dates into one total because only their contribution to the
// word count is visible.
async function readEssayTools(
  user: UserId,
  address: EssayAddress,
  now?: Date,
): Promise<EssayToolsView | undefined> {
  "use cache";
  const timeZone = sql`${users.timeZone}`;
  const grimoireToday = dateInTimeZone(databaseInstant(now), timeZone);
  const changeDate = dateInTimeZone(sql`${essayWordChanges.at}`, timeZone);
  const summaryDate = sql`greatest(${changeDate}, ${grimoireToday} - ${TALLY_DAYS}::int)`;
  const rows = await withAppErrors("readEssayTools", () =>
    getDb()
      .select({
        title: passages.name,
        wordGoal: passages.essayWordGoal,
        paragraphCount: PARAGRAPH_COUNT,
        today: sql<string>`${grimoireToday}::text`,
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
        date: sql<string | null>`days.date`,
        total: sql<number>`coalesce(days.total, 0)`,
      })
      .from(passages)
      .innerJoin(quests, eq(quests.id, passages.questId))
      .innerJoin(users, eq(users.id, quests.userId))
      .leftJoin(
        sql`lateral (
        select ${summaryDate}::text as date, sum(${DELTA})::int as total
        from ${essayWordChanges}
        where ${essayWordChanges.essayId} = ${passages.id}
        group by 1
      ) as days`,
        sql`true`,
      )
      .where(essayScope(user, address)),
  );
  const [essay] = rows;
  if (essay === undefined) {
    keepGrimoireRead(user, address.questId);
    return undefined;
  }
  const { title, today, wordGoal, paragraphCount, secondsLeft } = essay;
  keepReadToday(user, [{ id: address.questId, secondsLeft }]);
  const totals = new Map(rows.map(({ date, total }) => [date, total]));
  return {
    id: address.essayId,
    title,
    today,
    count: rows.reduce((sum, { total }) => sum + total, 0),
    wordGoal,
    paragraphCount,
    days: datesUpTo(today, TALLY_DAYS).map((date) => ({
      date,
      total: totals.get(date) ?? 0,
    })),
  };
}

export { DELTA, readEssayTools };
