import { eq, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { WORDS_PER_EXPERIENCE } from "@/data/features/experience/experience.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface WordChange {
  readonly nodeId: NodeId;
  readonly wordsBefore: number;
  readonly wordsAfter: number;
}

const DELTA: SQL = sql`${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore}`;

type ChangeKind = (typeof essayWordChanges.$inferInsert)["kind"];

// The running total at the end of each whole change, in the order the
// essay lock let those changes through. The day comes from the receipt
// time, which also puts each row in its sprint.
function dayProgress(essay: SQL, day: SQL): SQL {
  return sql`
    select coalesce(sum(delta), 0)::int as total,
           greatest(0, max(running) filter (where ends_change))::int as high
    from (
      select ${essayWordChanges.endsChange}, (${DELTA}) as delta,
             sum(${DELTA}) over (order by ${essayWordChanges.id}) as running
      from ${essayWordChanges}
      where ${essayWordChanges.essayId} = ${essay}
        and ${dateInTimeZone(sql`${essayWordChanges.at}`, sql`${users.timeZone}`)} = ${day}
    ) as essay_changes
  `;
}

// Gives user a Writing event for each hundred words that takes the essay
// past its high point of the day.
function writingEvents(
  { address: { essayId, grimoireId }, user, at }: EssayWrite,
  delta: number,
): SQL {
  const instant = databaseInstant(at);
  const day = dateInTimeZone(instant, sql`${users.timeZone}`);
  const progress = dayProgress(sql`${essayId}::uuid`, day);
  return sql`(
    insert into events (
      user_id, event, grimoire_id, source, gained_at, recorded_at
    )
    select
      ${user}::uuid, 'writing', ${grimoires.id},
      concat_ws(':', ${essayId}::text, ${day}::text, hundred),
      ${instant}, ${instant}
    from ${grimoires}
    inner join ${users} on ${eq(users.id, grimoires.userId)}
    cross join lateral (${progress}) as progress
    cross join lateral generate_series(
      progress.high / ${WORDS_PER_EXPERIENCE}::int + 1,
      (progress.total + ${delta}::int) / ${WORDS_PER_EXPERIENCE}::int
    ) as hundred
    where ${eq(grimoires.id, grimoireId)}
  )`;
}

// The queries that record the changes, to save under the essay lock. A split,
// join or restored branch has many rows but only one effect on the day's high
// point. Restoring prose changes the count without earning an event.
function wordWrites(
  write: EssayWrite,
  kind: ChangeKind,
  changes: readonly WordChange[],
): SQLWrapper[] {
  if (changes.length === 0) {
    return [];
  }
  const { tx, address, user, at } = write;
  const queries: SQLWrapper[] = [
    tx.insert(essayWordChanges).values(
      changes.map((change, index) => ({
        ...change,
        essayId: address.essayId,
        userId: user,
        at,
        kind,
        endsChange: index === changes.length - 1,
      })),
    ),
  ];
  const delta = changes.reduce(
    (sum, { wordsBefore, wordsAfter }) => sum + wordsAfter - wordsBefore,
    0,
  );
  if (kind === "save" && delta > 0) {
    queries.push(writingEvents(write, delta));
  }
  return queries;
}

export type { ChangeKind, WordChange };
export { wordWrites };
