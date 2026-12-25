import { or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireOpenTo,
  grimoirePendingFor,
} from "@/server/shared/db/owner-scope.ts";
import { keepRead, type OwnRead } from "@/server/shared/db/read-cache.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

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

function keepReadToday(
  user: UserId,
  rows: readonly OpenGrimoire[],
  pending: readonly GrimoireId[] = [],
  ownReads: readonly OwnRead[] = [],
): void {
  keepRead(user, [...rows.map(({ id }) => id), ...pending], {
    secondsLeft: soonestMidnight(rows),
    ownReads,
  });
}

function accountGrimoireIds(user: UserId): SQL<GrimoireId[]> {
  const affected = getDb()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(or(grimoireOpenTo(user), grimoirePendingFor(user)));
  return sql<GrimoireId[]>`array(${affected})`;
}

export { accountGrimoireIds, keepReadToday, secondsToMidnight };
