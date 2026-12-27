import {
  and,
  eq,
  isNotNull,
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
import type { NamedSelect } from "@/server/shared/db/read-rows.ts";
import {
  isAnyOf,
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const owner = alias(users, "owner");

const CLOCK: StatementPart<{ readonly now: SQL<Date> }> = statementPart(
  "clock",
  {
    now: sql`date_trunc('milliseconds', moment.at)`.mapWith(users.createdAt),
  },
);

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
  today: dateInTimeZone(CLOCK.only.now, sql`${owner.timeZone}`),
} as const;

const OPEN_GRIMOIRES: StatementPart<typeof OPEN_FIELDS> = statementPart(
  "open_grimoire",
  OPEN_FIELDS,
);

function openGrimoires(user: UserId): WithSubquery {
  return OPEN_GRIMOIRES.as((select) =>
    select
      .from(grimoires)
      .innerJoin(owner, eq(owner.id, grimoires.userId))
      .where(grimoireOpenTo(user)),
  );
}

const OPEN_IDS = new QueryBuilder()
  .select({ id: OPEN_GRIMOIRES.columns.id })
  .from(OPEN_GRIMOIRES.table);

function inOpenGrimoire(grimoireId: SQLWrapper): SQL<boolean> {
  return isAnyOf(grimoireId, OPEN_IDS);
}

function inActiveGrimoire(grimoireId: SQLWrapper): SQL<boolean> {
  return isAnyOf(
    grimoireId,
    new QueryBuilder()
      .select({ id: OPEN_GRIMOIRES.columns.id })
      .from(OPEN_GRIMOIRES.table)
      .where(eq(OPEN_GRIMOIRES.columns.status, "active")),
  );
}

function activeTasks(
  select: NamedSelect,
  matches: SQLWrapper | undefined,
  first: readonly SQL[] = [],
): SQLWrapper {
  return select
    .from(tasks)
    .innerJoin(
      OPEN_GRIMOIRES.table,
      eq(tasks.grimoireId, OPEN_GRIMOIRES.columns.id),
    )
    .innerJoin(passages, eq(passages.id, tasks.passageId))
    .where(
      and(
        inActiveGrimoire(tasks.grimoireId),
        matches,
        isNotNull(tasks.taskNumber),
      ),
    )
    .orderBy(
      ...first,
      OPEN_GRIMOIRES.columns.createdAt,
      OPEN_GRIMOIRES.columns.id,
      passages.position,
      tasks.position,
      tasks.id,
    );
}

export {
  activeTasks,
  CLOCK,
  clock,
  inActiveGrimoire,
  inOpenGrimoire,
  OPEN_GRIMOIRES,
  OPEN_IDS,
  openGrimoires,
};
