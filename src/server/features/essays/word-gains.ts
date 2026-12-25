import { type SQL, sql } from "drizzle-orm";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";

const WORD_DELTA: SQL = sql`${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore}`;

function changeDay(timeZone: SQL): SQL<string> {
  return dateInTimeZone(sql`${essayWordChanges.at}`, timeZone);
}

function dayTotal(timeZone: SQL): SQL {
  return sql`sum(${WORD_DELTA}) over (
    partition by ${essayWordChanges.essayId}, ${changeDay(timeZone)}
    order by ${essayWordChanges.id}
  )`;
}

function dayHigh(total: SQL, endsChange: SQL, window: SQL = sql``): SQL {
  return sql`greatest(0, max(${total}) filter (where ${endsChange}) ${window})`;
}

function writingSource(essay: SQL, day: SQL, hundred: SQL): SQL {
  return sql`concat_ws(':', ${essay}, ${day}, ${hundred})`;
}

function writingEssay(source: string): string | undefined {
  return source.split(":")[0];
}

export {
  changeDay,
  dayHigh,
  dayTotal,
  WORD_DELTA,
  writingEssay,
  writingSource,
};
