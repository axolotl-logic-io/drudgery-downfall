// How cached reads of grimoires are kept (src/server/shared/db/read-cache.ts).
// A read through one grimoire is tagged with that grimoire. A read across the
// user's grimoires, such as Home's, is tagged with every grimoire open to them,
// so a change in any of them, including one that adds the first row the read
// would find, expires it. A read that depends on today is kept until the next
// midnight of the grimoires it reads (src/server/shared/db/grimoire-today.ts).
import { or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireOpenTo,
  grimoirePendingFor,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads, keepRead } from "@/server/shared/db/read-cache.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

// Seconds from an instant to the next midnight in a time zone, at least one.
// Midnight becomes an instant before the subtraction, because a day when the
// clocks change is 23 or 25 hours long.
function secondsToMidnight(instant: SQL, timeZone: SQLWrapper): SQL<number> {
  return sql<number>`greatest(1, ceil(extract(epoch from ((date_trunc('day', ${instant} at time zone ${timeZone}) + interval '1 day') at time zone ${timeZone}) - ${instant})))::int`;
}

interface OpenGrimoire {
  readonly id: GrimoireId;
  readonly secondsLeft: number;
}

function soonestMidnight(open: readonly OpenGrimoire[]): number | undefined {
  if (open.length === 0) {
    return undefined;
  }
  return Math.min(...open.map(({ secondsLeft }) => secondsLeft));
}

// Keeps a read that depends on today, whose own rows give every grimoire it
// reads through and the seconds to that grimoire's next midnight. The pending
// grimoires are those it reads only the user's invitations to.
function keepReadToday(
  user: UserId,
  rows: readonly OpenGrimoire[],
  pending: readonly GrimoireId[] = [],
): void {
  keepRead(user, [...rows.map(({ id }) => id), ...pending], {
    secondsLeft: soonestMidnight(rows),
  });
}

// The ids of the grimoires whose reads show the user's name or day, for the
// statement that changes them.
function accountGrimoireIds(user: UserId): SQL<GrimoireId[]> {
  const affected = getDb()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(or(grimoireOpenTo(user), grimoirePendingFor(user)));
  return sql<GrimoireId[]>`array(${affected})`;
}

// Expires reads that show the user's name or their grimoires' day, given the
// ids from accountGrimoireIds.
function expireAccountReads(
  user: UserId,
  ids: readonly GrimoireId[] = [],
): void {
  expireReads({ accounts: [user], grimoires: ids });
}

export {
  accountGrimoireIds,
  expireAccountReads,
  keepReadToday,
  secondsToMidnight,
};
