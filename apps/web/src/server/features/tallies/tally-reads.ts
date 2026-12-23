// The tallies of a grimoire's tally passages, with their totals on the last
// TALLY_DAYS dates up to the grimoire's today
// (src/constants/features/tallies/tallies.ts). The changes to them are in
// src/server/features/tallies/tally-writes.ts.

import { and, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";

// A tally's total on a date, as text, so its JSON keeps every digit.
const TALLY_DAY_FIELDS = {
  date: tallyDays.localDate,
  total: sql`${tallyDays.total}::text`.mapWith(tallyDays.total),
} as const;

// A tally's own fields. tallyColumn adds its totals.
const TALLY_FIELDS = {
  id: tasks.id,
  passageId: tasks.passageId,
  text: tasks.text,
} as const;

// A tally's totals on the dates from first to last, and the sum of its
// totals over every date, for a query that reads its days.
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

// The tallies of a query's `grimoires` row, in passage order across its tally
// passages, with their totals on the last TALLY_DAYS dates up to today, the
// grimoire's date. The query must join the grimoire's owner as `users`.
function tallyColumn(user: UserId, today: SQL): SQL<readonly Tally[]> {
  const { days, sum } = totalsColumns(
    sql`${today} - ${TALLY_DAYS - 1}::int`,
    today,
  );
  const totals = new QueryBuilder()
    .select({ days: days.as("days"), sum: sum.as("sum") })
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
          eq(passages.grimoireId, grimoires.id),
          eq(passages.type, "tally"),
          passageOpenTo(user),
          eq(tasks.grimoireId, grimoires.id),
          taskOpenTo(user),
        ),
      )
      .orderBy(passages.position, tasks.position, tasks.id),
  );
}

export { TALLY_DAY_FIELDS, TALLY_FIELDS, tallyColumn, totalsColumns };
