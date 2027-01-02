import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { EVENT_KIND, type EventKind } from "@/domain/features/health/event-kind.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { ME } from "@/server/features/health/account-parts.ts";
import { inActiveGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { eventOwnedBy, type UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

type OpenGoals = ReadonlyMap<GoalId, string>;

type Account = Row<typeof ME.columns>;

interface AccountFacts extends Account {
  readonly open: OpenGoals;
  readonly activeEssays: number;
}

const OPEN_FIELDS = {
  id: OPEN_GOALS.columns.id,
  timeZone: OPEN_GOALS.columns.timeZone,
} as const;

type OpenGoal = Row<typeof OPEN_FIELDS>;

const OPEN_COLUMN: SQL<readonly OpenGoal[]> = readRows(OPEN_FIELDS, (select) =>
  select.from(OPEN_GOALS.table).orderBy(OPEN_FIELDS.id),
);

const ACTIVE_ESSAYS_COLUMN: SQL<number> = sql`${new QueryBuilder()
  .select({ essays: sql`count(*)` })
  .from(passages)
  .where(and(inActiveGoal(passages.goalId), eq(passages.type, "essay")))}`.mapWith(Number);

function recordedKind(name: string): EventKind | undefined {
  return EVENT_KIND.safeParse(name).data;
}

function checkOffsColumn(user: UserRef): SQL<number> {
  return sql`(
    select count(*) from ${events}
    where ${and(eventOwnedBy(user), eq(events.event, "checking-off"))}
  )`.mapWith(Number);
}

function accountFactsOf(
  account: Account,
  open: readonly OpenGoal[],
  activeEssays: number,
): AccountFacts {
  return {
    ...account,
    open: new Map(open.map(({ id, timeZone }) => [id, timeZone])),
    activeEssays,
  };
}

export type { AccountFacts };
export { ACTIVE_ESSAYS_COLUMN, accountFactsOf, checkOffsColumn, OPEN_COLUMN, recordedKind };
