// The words an essay gains: only those above its highest total of the day.
// A save's Writing events (src/server/features/essays/essay-word-writes.ts) and
// the health replay (src/server/features/health/word-fact-reads.ts) both count
// them with these parts.
import { type SQL, sql } from "drizzle-orm";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";

const WORD_DELTA: SQL = sql`${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore}`;

// The day of a change in its grimoire owner's time zone.
function changeDay(timeZone: SQL): SQL<string> {
  return dateInTimeZone(sql`${essayWordChanges.at}`, timeZone);
}

// The words that a day's changes add up to at each change, in the order the
// essay lock let them through.
function dayTotal(timeZone: SQL): SQL {
  return sql`sum(${WORD_DELTA}) over (
    partition by ${essayWordChanges.essayId}, ${changeDay(timeZone)}
    order by ${essayWordChanges.id}
  )`;
}

// The highest of a day's totals, over a window when given one. Only the total
// at the end of a whole change counts: a split passes others on the way.
function dayHigh(total: SQL, endsChange: SQL, window: SQL = sql``): SQL {
  return sql`greatest(0, max(${total}) filter (where ${endsChange}) ${window})`;
}

// A Writing event's source: its essay, its day and which hundred of the day's
// words it is for.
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
