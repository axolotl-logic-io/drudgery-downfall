import { sql } from "drizzle-orm";
import { z } from "zod";
import type { EssayWords } from "@/domain/health/health.ts";
import type { UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import type { AccountFacts } from "@/server/db/features/health/account-fact-reads.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { dateInTimeZone } from "@/server/db/shared/grimoire-today.ts";
import { essayWordChanges } from "@/server/db/tables/essays.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";

const WORD_SAVE = z.object({
  essay: PASSAGE_ID,
  at: z.coerce.date(),
  words: z.coerce.number(),
  active: z.boolean(),
});

// The user's saves that gained words, in essays of quests open to them.
// Group paragraph changes into whole saves before measuring each essay's
// quest-day high. Other writers' changes affect the high for the essay.
async function readWordFacts(
  db: Database,
  user: UserId,
  { now, open, hasEssays }: AccountFacts,
): Promise<readonly EssayWords[]> {
  if (!hasEssays) {
    return [];
  }
  const result = await db.execute(sql`
    with changes as (
      select w.*, q.status = 'active' as active,
             ${dateInTimeZone(sql`w.at`, sql`owner.time_zone`)} as day,
             count(*) filter (where w.ends_change) over (
               partition by w.essay_id order by w.id rows between unbounded preceding and 1 preceding
             ) as change
      from ${essayWordChanges} w
      join ${passages} l on l.id = w.essay_id
      join ${quests} q on q.id = l.quest_id
      join ${users} owner on owner.id = q.user_id
      where w.at <= ${databaseInstant(now)}
        and q.id in (${sql.join(
          [...open.keys()].map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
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
    )
    select essay, at, words, active
    from gains where user_id = ${user}::uuid and kind = 'save' and delta > 0 and words > 0
    order by id
  `);
  return WORD_SAVE.array().parse(result.rows);
}

export { readWordFacts };
