// The parts that a read across a user's grimoires starts from: the time, and
// every grimoire open to them. A statement that uses OPEN_GRIMOIRES needs both
// parts, the clock first.
import {
  eq,
  type SQL,
  type SQLWrapper,
  sql,
  type WithSubquery,
} from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  isAnyOf,
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const owner = alias(users, "owner");

// JavaScript dates hold milliseconds, so the time is cut to those before SQL
// compares anything with it.
const CLOCK: StatementPart<{ readonly now: SQL<Date> }> = statementPart(
  "clock",
  {
    now: sql`date_trunc('milliseconds', moment.at)`.mapWith(users.createdAt),
  },
);

// The time, the database's unless given.
function clock(instant: SQL = databaseInstant()): WithSubquery {
  return CLOCK.as((select) =>
    select.from(sql`(select ${instant} as at) as moment`),
  );
}

const OPEN_FIELDS = {
  id: grimoires.id,
  name: grimoires.name,
  status: grimoires.status,
  createdAt: grimoires.createdAt,
  timeZone: owner.timeZone,
  // The date in the grimoire, which is its owner's.
  today: dateInTimeZone(CLOCK.only.now, sql`${owner.timeZone}`),
} as const;

const OPEN_GRIMOIRES: StatementPart<typeof OPEN_FIELDS> = statementPart(
  "open_grimoire",
  OPEN_FIELDS,
);

// Every grimoire open to the user.
function openGrimoires(user: UserId): WithSubquery {
  return OPEN_GRIMOIRES.as((select) =>
    select
      .from(grimoires)
      .innerJoin(owner, eq(owner.id, grimoires.userId))
      .where(grimoireOpenTo(user)),
  );
}

// Whether an indexed column holds a grimoire open to the user.
function inOpenGrimoire(grimoireId: SQLWrapper): SQL<boolean> {
  return isAnyOf(
    grimoireId,
    new QueryBuilder()
      .select({ id: OPEN_GRIMOIRES.columns.id })
      .from(OPEN_GRIMOIRES.table),
  );
}

// Whether an indexed column holds an Active grimoire open to the user.
function inActiveGrimoire(grimoireId: SQLWrapper): SQL<boolean> {
  return isAnyOf(
    grimoireId,
    new QueryBuilder()
      .select({ id: OPEN_GRIMOIRES.columns.id })
      .from(OPEN_GRIMOIRES.table)
      .where(eq(OPEN_GRIMOIRES.columns.status, "active")),
  );
}

export {
  CLOCK,
  clock,
  inActiveGrimoire,
  inOpenGrimoire,
  OPEN_GRIMOIRES,
  openGrimoires,
};
