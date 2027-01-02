import { eq, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { WORDS_PER_GOLD_DROP, WRITING_GOLD_DROP } from "@/data/features/potions/potions.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import {
  changeDay,
  dayHigh,
  dayTotal,
  WORD_DELTA,
  writingSource,
} from "@/server/features/essays/word-gains.ts";
import { droppedGold } from "@/server/features/potions/dropped-gold.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface WordChange {
  readonly nodeId: NodeId;
  readonly wordsBefore: number;
  readonly wordsAfter: number;
}

type ChangeKind = (typeof essayWordChanges.$inferInsert)["kind"];

function dayProgress(essay: SQL, day: SQL): SQL {
  const timeZone = sql`${users.timeZone}`;
  return sql`
    select coalesce(sum(delta), 0)::int as total,
           ${dayHigh(sql`running`, sql`ends_change`)}::int as high
    from (
      select ${essayWordChanges.endsChange}, (${WORD_DELTA}) as delta,
             ${dayTotal(timeZone)} as running
      from ${essayWordChanges}
      where ${essayWordChanges.essayId} = ${essay}
        and ${changeDay(timeZone)} = ${day}
    ) as essay_changes
  `;
}

/** Records an event, with its gold, for each hundred words above the day's highest count. */
function writingEvents({ address: { essayId, goalId }, user, at }: EssayWrite, delta: number): SQL {
  const instant = databaseInstant(at);
  const day = dateInTimeZone(instant, sql`${users.timeZone}`);
  const progress = dayProgress(sql`${essayId}::uuid`, day);
  return sql`(
    insert into events (
      user_id, event, goal_id, source, gained_at, recorded_at, gold
    )
    select
      ${user}::uuid, 'writing', ${goals.id},
      ${writingSource(sql`${essayId}::text`, sql`${day}::text`, sql`hundred`)},
      ${instant}, ${instant}, ${droppedGold(WRITING_GOLD_DROP)}
    from ${goals}
    inner join ${users} on ${eq(users.id, goals.userId)}
    cross join lateral (${progress}) as progress
    cross join lateral generate_series(
      progress.high / ${WORDS_PER_GOLD_DROP}::int + 1,
      (progress.total + ${delta}::int) / ${WORDS_PER_GOLD_DROP}::int
    ) as hundred
    where ${eq(goals.id, goalId)}
  )`;
}

/** Records the words that this save adds to the day's highest count as a hit. */
function wordHit(
  { address: { essayId, goalId }, user, at }: EssayWrite,
  newWords: number,
  skirmish: SkirmishId,
): SQL {
  const instant = databaseInstant(at);
  const day = dateInTimeZone(instant, sql`${users.timeZone}`);
  return sql`(
    insert into skirmish_words (skirmish_id, user_id, at, words)
    select
      ${skirmish}::uuid, ${user}::uuid, ${instant},
      progress.total + ${newWords}::int - progress.high
    from ${goals}
    inner join ${users} on ${eq(users.id, goals.userId)}
    cross join lateral (${dayProgress(sql`${essayId}::uuid`, day)}) as progress
    where ${eq(goals.id, goalId)}
      and progress.total + ${newWords}::int > progress.high
  )`;
}

interface WordWrites {
  readonly queries: readonly SQLWrapper[];
  /** How many more words the essay has after a save. */
  readonly newWords: number;
}

function wordWrites(
  write: EssayWrite,
  kind: ChangeKind,
  changes: readonly WordChange[],
): WordWrites {
  if (changes.length === 0) {
    return { queries: [], newWords: 0 };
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
  const newWords = kind === "save" ? Math.max(0, delta) : 0;
  if (newWords > 0) {
    queries.push(writingEvents(write, newWords));
  }
  return { queries, newWords };
}

export type { ChangeKind, WordChange };
export { wordHit, wordWrites };
