// The tallies of a quest's tally lists, with their totals on the last
// TALLY_DAYS dates up to the quest's today (src/constants/features/tallies/tallies.ts).
// The changes to them are in src/server/features/tallies/tally-writes.ts.

import { and, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";

// Postgres's JSON for a tally's totals on the dates shown.
const TALLY_TOTAL_DAYS: z.ZodType<readonly TallyDay[]> = z.array(
  z.object({ date: z.string(), total: z.string() }),
);

// A tally's totals on the dates from first to last, and the sum of its
// totals over every date, for a query that reads its days.
function totalsColumns(
  first: SQL,
  last: SQL,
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

// A tally with its totals, as tallyColumn's JSON gives it.
const TALLIES: z.ZodType<readonly Tally[]> = z.array(
  z.object({
    id: TASK_ID,
    listId: PASSAGE_ID,
    text: z.string(),
    days: TALLY_TOTAL_DAYS,
    sum: z.string(),
  }),
);

// The tallies of a query's `quests` row as one JSON column, in list order
// across its tally lists, with their totals on the last TALLY_DAYS dates up
// to today, the quest's date. The query must join the quest's owner as
// `users`. toTallies parses the column.
function tallyColumn(user: UserId, today: SQL): SQL<unknown> {
  const query = new QueryBuilder();
  const { days, sum } = totalsColumns(
    sql`${today} - ${TALLY_DAYS - 1}::int`,
    today,
  );
  const totals = query
    .select({ days: days.as("days"), sum: sum.as("sum") })
    .from(tallyDays)
    .where(and(eq(tallyDays.listItemId, tasks.id), tallyDayOpenTo(user)))
    .as("totals");
  return jsonRows(
    query
      .select({
        id: tasks.id,
        listId: sql`${tasks.listId}`.as("listId"),
        text: tasks.text,
        days: totals.days,
        sum: totals.sum,
      })
      .from(passages)
      .innerJoin(tasks, eq(tasks.listId, passages.id))
      .leftJoinLateral(totals, sql`true`)
      .where(
        and(
          eq(passages.questId, quests.id),
          eq(passages.type, "tally"),
          passageOpenTo(user),
          eq(tasks.questId, quests.id),
          taskOpenTo(user),
        ),
      )
      .orderBy(passages.position, tasks.position, tasks.id),
  );
}

function toTallies(column: unknown): readonly Tally[] {
  return TALLIES.parse(column);
}

export { TALLY_TOTAL_DAYS, tallyColumn, toTallies, totalsColumns };
