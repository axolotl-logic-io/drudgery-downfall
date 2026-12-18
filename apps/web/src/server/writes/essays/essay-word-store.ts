import { eq, type SQL, sql } from "drizzle-orm";
import type { Transaction } from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import { dateInTimeZone } from "@/server/infrastructure/db/grimoire-today.ts";
import { essayWordChanges } from "@/server/infrastructure/db/tables/essays.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { DELTA } from "@/server/reads/essays/essay-word-reads.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import { WORDS_PER_EXPERIENCE } from "@/shared/domain/essays/essay-words.ts";
import type { NodeId } from "@/shared/domain/essays/outline.ts";
import type { UserId } from "@/shared/domain/ids.ts";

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

export type { WordChange };
export { recordWords };
