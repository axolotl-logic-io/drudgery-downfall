import { and, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { passageOpenTo, tallyDayOpenTo, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";

const TALLY_DAY_FIELDS = {
  date: tallyDays.localDate,
  total: tallyDays.total,
} as const;

const TALLY_FIELDS = {
  id: tasks.id,
  passageId: tasks.passageId,
  text: tasks.text,
} as const;

function totalsColumns(
  first: SQL,
  last: SQL,
): { readonly days: SQL<readonly TallyDay[]>; readonly sum: SQL<string> } {
  const { localDate, total } = tallyDays;
  const shown = and(gte(localDate, first), lte(localDate, last));
  const day = readObject(TALLY_DAY_FIELDS);
  return {
    days: sql<
      readonly TallyDay[]
    >`coalesce(json_agg(${day} order by ${localDate}) filter (where ${shown}), '[]')`,
    sum: sql<string>`coalesce(sum(${total}), 0)::text`,
  };
}

interface TalliesRead {
  /** Reads only the tally with this ID. */
  readonly only?: string;
  /** The earliest day to list. The sum has every day. */
  readonly first?: SQL;
}

function tallyColumn(
  user: UserId,
  today: SQL,
  { only, first = sql`${today} - ${TALLY_DAYS - 1}::int` }: TalliesRead = {},
): SQL<readonly Tally[]> {
  const { days, sum } = totalsColumns(first, today);
  const totals = new QueryBuilder()
    .select({ days: days.as("tally_days"), sum: sum.as("sum") })
    .from(tallyDays)
    .where(and(eq(tallyDays.taskId, tasks.id), tallyDayOpenTo(user)))
    .as("totals");
  const fields = {
    ...TALLY_FIELDS,
    days: sql<readonly TallyDay[]>`${totals.days}`,
    sum: sql<string>`${totals.sum}`,
  };
  return readRows(fields, (select) =>
    select
      .from(passages)
      .innerJoin(tasks, eq(tasks.passageId, passages.id))
      .leftJoinLateral(totals, sql`true`)
      .where(
        and(
          eq(passages.goalId, goals.id),
          eq(passages.type, "tally"),
          passageOpenTo(user),
          eq(tasks.goalId, goals.id),
          taskOpenTo(user),
          only === undefined ? undefined : eq(tasks.id, sql`${only}::uuid`),
        ),
      )
      .orderBy(passages.position, tasks.position, tasks.id),
  );
}

export { TALLY_DAY_FIELDS, TALLY_FIELDS, tallyColumn, totalsColumns };
