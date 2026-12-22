// How cached reads of quests are kept
// (src/server/db/shared/read-cache.ts). A read through one quest is tagged with
// that quest. A read across the user's quests, such as Home's, is tagged with
// every quest open to them, so a change in any of them, including one that adds
// the first row the read would find, expires it. A read that depends on today
// is kept until the next midnight of the quests it reads
// (src/server/db/shared/grimoire-today.ts).
import { eq, inArray, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  grimoireOpenTo,
  grimoirePendingFor,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads, keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { users } from "@/server/db/tables/users.ts";
import { zoteroNotes } from "@/server/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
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

// The quests open to user.
function openGrimoires(user: UserId): Promise<readonly OpenGrimoire[]> {
  return withAppErrors("openGrimoires", () =>
    getDb()
      .select({
        id: quests.id,
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .where(grimoireOpenTo(user)),
  );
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

// Keeps a read across every quest open to user that does not depend on the
// date, such as their quests' names.
async function keepGrimoiresRead(user: UserId): Promise<void> {
  keepRead(user, grimoireIds(await openGrimoires(user)));
}

// Keeps a read that depends on today, whose own rows give every quest it
// reads through and the seconds to that quest's next midnight.
function keepReadToday(user: UserId, rows: readonly OpenGrimoire[]): void {
  keepRead(user, grimoireIds(rows), soonestMidnight(rows));
}

// Keeps a read across every quest open to user that depends on today.
async function keepGrimoiresReadToday(user: UserId): Promise<void> {
  keepReadToday(user, await openGrimoires(user));
}

// Keeps a read through one quest that does not depend on the date.
function keepGrimoireRead(user: UserId, quest: GrimoireId): void {
  keepRead(user, [quest]);
}

// Expires reads that show the user's name or their quests' day. A reference
// note can still show the user's name after they leave its quest.
async function expireAccountReads(user: UserId): Promise<void> {
  const rows = await withAppErrors("expireAccountReads", () => {
    const db = getDb();
    return db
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
  });
  expireReads({
    accounts: [user],
    quests: grimoireIds(rows),
  });
}

export {
  expireAccountReads,
  keepGrimoireRead,
  keepGrimoiresRead,
  keepGrimoiresReadToday,
  keepReadToday,
  secondsToMidnight,
};
