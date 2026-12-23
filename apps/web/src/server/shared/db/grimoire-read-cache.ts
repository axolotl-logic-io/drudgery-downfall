// How cached reads of quests are kept
// (src/server/shared/db/read-cache.ts). A read through one quest is tagged with
// that quest. A read across the user's quests, such as Home's, is tagged with
// every quest open to them, so a change in any of them, including one that adds
// the first row the read would find, expires it. A read that depends on today
// is kept until the next midnight of the quests it reads
// (src/server/shared/db/grimoire-today.ts).
import { eq, inArray, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireOpenTo,
  grimoirePendingFor,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads, keepRead } from "@/server/shared/db/read-cache.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroNotes } from "@/server/shared/db/tables/zotero.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// Seconds from an instant to the next midnight in a time zone, at least one.
// Midnight becomes an instant before the subtraction, because a day when the
// clocks change is 23 or 25 hours long.
function secondsToMidnight(instant: SQL, timeZone: SQLWrapper): SQL<number> {
  return sql<number>`greatest(1, ceil(extract(epoch from ((date_trunc('day', ${instant} at time zone ${timeZone}) + interval '1 day') at time zone ${timeZone}) - ${instant})))::int`;
}

interface OpenGrimoire {
  readonly id: string;
  readonly secondsLeft: number;
}

function grimoireIds(rows: readonly { readonly id: string }[]): GrimoireId[] {
  return rows.flatMap(({ id }) => parseGrimoireId(id) ?? []);
}

function soonestMidnight(open: readonly OpenGrimoire[]): number | undefined {
  if (open.length === 0) {
    return undefined;
  }
  return Math.min(...open.map(({ secondsLeft }) => secondsLeft));
}

// Keeps a read that depends on today, whose own rows give every quest it
// reads through and the seconds to that quest's next midnight. The pending
// quests are those it reads only the user's invitations to.
function keepReadToday(
  user: UserId,
  rows: readonly OpenGrimoire[],
  pending: readonly GrimoireId[] = [],
): void {
  keepRead(user, [...grimoireIds(rows), ...pending], {
    secondsLeft: soonestMidnight(rows),
  });
}

// The ids of the quests whose reads show the user's name or day, for the
// statement that changes them. A reference note can still show the user's
// name after they leave its quest.
function accountGrimoireIds(user: UserId): SQL<string[]> {
  const db = getDb();
  const affected = db
    .select({ id: quests.id })
    .from(quests)
    .where(
      or(
        grimoireOpenTo(user),
        grimoirePendingFor(user),
        inArray(
          quests.id,
          db
            .select({ questId: zoteroNotes.questId })
            .from(zoteroNotes)
            .where(eq(zoteroNotes.writtenBy, user)),
        ),
      ),
    );
  return sql<string[]>`array(${affected})`;
}

// Expires reads that show the user's name or their quests' day, given the
// ids from accountGrimoireIds.
function expireAccountReads(user: UserId, ids: readonly string[] = []): void {
  expireReads({
    accounts: [user],
    quests: ids.flatMap((id) => parseGrimoireId(id) ?? []),
  });
}

export {
  accountGrimoireIds,
  expireAccountReads,
  keepReadToday,
  secondsToMidnight,
};
