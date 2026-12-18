import { and, eq, type SQL, sql } from "drizzle-orm";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { getDb, type Transaction } from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import { essayWordChanges, outlineNodes } from "@/server/infrastructure/db/tables/essays.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import { keepGrimoireReadToday } from "@/server/reads/grimoires/grimoire-reads.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { dateInTimeZone } from "@/server/shared/grimoires/grimoire-today.ts";
import { PASSAGE_ID, type PassageId } from "@/shared/domain/passages/passage.ts";
import { datesUpTo } from "@/shared/domain/streaks/streaks.ts";
import { TALLY_DAYS } from "@/shared/domain/tallies/tally.ts";
import type { EssayAddress } from "./essay-store.ts";
import { type EssayToolsView, WORDS_PER_EXPERIENCE } from "@/shared/domain/essays/essay-words.ts";
import type { NodeId } from "@/shared/domain/essays/outline.ts";

interface WordChange {
  readonly nodeId: NodeId;
  readonly wordsBefore: number;
  readonly wordsAfter: number;
}

interface WordWrite {
  readonly tx: Transaction;
  readonly address: EssayAddress;
  readonly user: UserId;
  readonly at: Date;
}

type ChangeKind = (typeof essayWordChanges.$inferInsert)["kind"];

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

function hundreds(words: number): number {
  return Math.floor(words / WORDS_PER_EXPERIENCE);
}

// Called under the essay lock. A split, join or restored branch has many
// rows but only one effect on the day's high point. Restoring prose changes
// the count without earning an event.
async function recordWords(
  { tx, address: { essayId, questId }, user, at }: WordWrite,
  kind: ChangeKind,
  changes: readonly WordChange[],
): Promise<void> {
  if (changes.length === 0) {
    return;
  }
  const delta = changes.reduce(
    (sum, { wordsBefore, wordsAfter }) => sum + wordsAfter - wordsBefore,
    0,
  );
  if (kind === "save" && delta > 0) {
    const day = dateInTimeZone(databaseInstant(at), sql`${users.timeZone}`);
    const progress = dayProgress(sql`${essayId}::uuid`, day);
    const [before] = await tx
      .select({
        day: sql<string>`${day}::text`,
        total: sql<number>`progress.total`,
        high: sql<number>`progress.high`,
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .innerJoin(sql`lateral (${progress}) as progress`, sql`true`)
      .where(eq(quests.id, questId));
    if (before !== undefined) {
      const earned = hundreds(before.total + delta) - hundreds(before.high);
      if (earned > 0) {
        const sources = Array.from(
          { length: earned },
          (_, index) =>
            `${essayId}:${before.day}:${hundreds(before.high) + index + 1}`,
        );
        await recordEvents(tx, { user, questId, at }, "writing", sources);
      }
    }
  }
  await tx.insert(essayWordChanges).values(
    changes.map((change, index) => ({
      ...change,
      essayId,
      userId: user,
      at,
      kind,
      endsChange: index === changes.length - 1,
    })),
  );
}

// The ledger is the source of both the word count and its day totals. Fold
// earlier dates into one total because only their contribution to the
// word count is visible.
async function essayCounts(
  user: UserId,
  questId: GrimoireId,
  essayId: PassageId,
  now?: Date,
): Promise<readonly EssayToolsView[]> {
  const grimoireToday = dateInTimeZone(
    databaseInstant(now),
    sql`${users.timeZone}`,
  );
  const summaryDate = sql`greatest(${dateInTimeZone(sql`${essayWordChanges.at}`, sql`${users.timeZone}`)}, ${grimoireToday} - ${TALLY_DAYS}::int)`;
  const rows = await getDb()
    .select({
      id: passages.id,
      title: passages.name,
      wordGoal: passages.essayWordGoal,
      paragraphCount: PARAGRAPH_COUNT,
      today: sql<string>`${grimoireToday}::text`,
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
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.type, "essay"),
        passageOpenTo(user),
        eq(passages.id, essayId),
      ),
    )
    .orderBy(passages.position, passages.id);
  return Array.from(
    Map.groupBy(rows, ({ id }) => id),
    ([id, entries]) => {
      const [essay] = entries;
      if (essay === undefined) {
        throw new Error("Missing essay word totals");
      }
      const { title, today, wordGoal, paragraphCount } = essay;
      const totals = new Map(entries.map(({ date, total }) => [date, total]));
      return {
        id: PASSAGE_ID.parse(id),
        title,
        today,
        count: entries.reduce((sum, { total }) => sum + total, 0),
        wordGoal,
        paragraphCount,
        days: datesUpTo(today, TALLY_DAYS).map((date) => ({
          date,
          total: totals.get(date) ?? 0,
        })),
      };
    },
  );
}

async function readEssayTools(
  user: UserId,
  address: EssayAddress,
  now?: Date,
): Promise<EssayToolsView | undefined> {
  "use cache";
  await keepGrimoireReadToday(user, address.questId);
  return withAppErrors("readEssayTools", async () => {
    const [essay] = await essayCounts(
      user,
      address.questId,
      address.essayId,
      now,
    );
    return essay;
  });
}

export type { WordChange };
export { readEssayTools, recordWords };
