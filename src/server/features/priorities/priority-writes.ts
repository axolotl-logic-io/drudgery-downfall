import { eq, sql } from "drizzle-orm";
import type { RatedPair } from "@/domain/features/priorities/priority-pair.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ratingAfter } from "@/rules/features/priorities/priority-rating.ts";
import { setPrioritize } from "@/server/features/priorities/prioritize-flag-writes.ts";
import { ratedItems } from "@/server/features/priorities/priority-reads.ts";
import { clock, openGrimoires } from "@/server/shared/db/open-grimoires.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const SCORES = { win: 1, draw: 0.5, loss: 0 } as const;

function ratePair(user: UserId, { first, second, result }: RatedPair): Promise<WriteResult> {
  return saveChange(
    { name: "ratePair", user, changed: { accounts: [user] } },
    async (tx): Promise<WriteResult> => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, user)).for("no key update");
      const [one, other] = await tx
        .with(clock(), openGrimoires(user))
        .select({
          rating: sql<number>`item.rating`,
          deviation: sql<number>`item.deviation`,
          volatility: sql<number>`item.volatility`,
        })
        .from(sql`${ratedItems(user)} item`)
        .where(sql`item.id in (${first}, ${second})`)
        .orderBy(sql`item.id = ${second}`);
      if (one === undefined || other === undefined) {
        return { kind: "missing" };
      }
      const score = SCORES[result];
      await tx.insert(priorityMatches).values([
        {
          userId: user,
          itemId: first,
          opponentId: second,
          score,
          ...ratingAfter(one, other, score),
        },
        {
          userId: user,
          itemId: second,
          opponentId: first,
          score: 1 - score,
          ...ratingAfter(other, one, 1 - score),
        },
      ]);
      return { kind: "saved" };
    },
  );
}

async function savePrioritizeSetting(user: UserId, isOn: boolean): Promise<void> {
  await withAppErrors("savePrioritizeSetting", () => setPrioritize(user, isOn), user);
  expireReads({ accounts: [user], users: [user] });
}

export { ratePair, savePrioritizeSetting };
