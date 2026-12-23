import { type SQL, sql } from "drizzle-orm";
import type { EssayWords } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ANY_OPEN_GRIMOIRE } from "@/server/features/health/account-fact-reads.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { readRowsSql } from "@/server/shared/db/read-rows.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

// Group paragraph changes into whole saves before measuring each essay's
// quest-day high. Other writers' changes affect the high for the essay.
const WORD_GAIN_PARTS: SQL = sql`
  changes as (
    select w.*, q.status = 'active' as active,
           ${dateInTimeZone(sql`w.at`, sql`q.time_zone`)} as day,
           count(*) filter (where w.ends_change) over (
             partition by w.essay_id order by w.id rows between unbounded preceding and 1 preceding
           ) as change
    from ${essayWordChanges} w
    join ${passages} l on l.id = w.essay_id
    join open_quest q on q.id = l.quest_id
    where w.at <= (select now from me)
      and w.essay_id = any(array(
        select id from ${passages} where quest_id = ${ANY_OPEN_GRIMOIRE} and type = 'essay'
      ))
  ), whole as (
    select max(id) as id, essay_id as essay, user_id, at, active, day, kind,
           sum(words_after - words_before) as delta
    from changes
    group by essay_id, change, user_id, at, active, day, kind
    having bool_or(ends_change)
  ), totals as (
    select *, sum(delta) over (partition by essay, day order by id) as total
    from whole
  ), gains as (
    select *, total - greatest(0, max(total) over (
      partition by essay, day order by id rows between unbounded preceding and 1 preceding
    )) as words
    from totals
  )`;

// One save of an essay and the words it gained. active is whether the
// essay's quest is.
const WORD_FIELDS = {
  essay: sql`gains.essay`.mapWith(passages.id),
  at: sql`gains.at`.mapWith(essayWordChanges.at),
  words: sql`gains.words::text`.mapWith(Number),
  active: sql<boolean>`gains.active`,
} as const;

// The user's saves that gained words, in essays of quests open to them.
function wordsColumn(user: UserId): SQL<readonly EssayWords[]> {
  return readRowsSql(
    WORD_FIELDS,
    (columns) => sql`select ${columns} from gains
    where user_id = ${user} and kind = 'save' and delta > 0 and gains.words > 0
    order by gains.id`,
  );
}

export { WORD_FIELDS, WORD_GAIN_PARTS, wordsColumn };
