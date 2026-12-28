import { and, eq, type SQL, sql } from "drizzle-orm";
import type { Breadcrumb } from "@/domain/features/analytics/error-report.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { readReleaseIfSet } from "@/server/shared/env.ts";

interface ErrorReport {
  readonly source: "server" | "browser";
  readonly at: Date;
  readonly facts: ErrorFacts;
  /** Leave it out only when nobody was signed in, or nobody can tell. */
  readonly account?: UserId | undefined;
  readonly operation?: string | undefined;
  readonly route?: string | undefined;
  readonly digest?: string | undefined;
  readonly browser?: string | undefined;
  readonly device?: string | undefined;
  readonly grimoireId?: GrimoireId | undefined;
  readonly pageLoadId?: string | undefined;
  readonly breadcrumbs?: readonly Breadcrumb[] | undefined;
}

interface CountedReport {
  readonly fingerprint: string;
  readonly report: ErrorReport;
  readonly count: number;
}

// After this many rows in a day, repeats only raise the last row's count.
const ROWS_PER_DAY = 20;

// Anyone can post browser errors, so each source has its own limit. A flood of
// made-up browser errors can't hide a new server error.
const NEW_GROUPS_PER_DAY = 200;

const DIGEST = /^[\w@-]{1,100}$/u;

function isOnDayOf(at: Date, column: SQL): SQL {
  const day = sql`date_trunc('day', ${databaseInstant(at)}, 'UTC')`;
  return sql`${column} >= ${day} and ${column} < ${day} + interval '1 day'`;
}

// This is empty when the account is gone. An empty user_id means that nobody
// was signed in, so an error from a deleted account isn't saved.
// The lock keeps the account until the row is saved.
function accountRow(account: UserId | undefined): SQL {
  if (account === undefined) {
    return sql`(select null::uuid as id, true as is_on) as account`;
  }
  return sql`(select ${users.id} as id, ${users.isAnalyticsOn} as is_on
    from ${users} where ${users.id} = ${account}
    for key share) as account`;
}

function isFrom(account: UserId | undefined): SQL {
  return account === undefined
    ? sql`user_id is null`
    : sql`user_id = ${account}`;
}

// Two first saves of one problem meet at the unique fingerprint, and the
// second one updates the first one's group. The update also locks the group, so
// that insertEvent counts every earlier row.
async function saveGroup(
  tx: Transaction,
  { fingerprint, report }: CountedReport,
): Promise<string | undefined> {
  const { source, operation, account, facts } = report;
  const at = databaseInstant(report.at);
  const { rows } = await tx.execute<{ id: string }>(sql`
    insert into ${errorGroups} (
      fingerprint, source, name, operation, message, first_seen_at, last_seen_at
    )
    select ${fingerprint}, ${source}, ${facts.name}, ${operation ?? null},
      ${facts.message}, ${at}, ${at}
    from ${accountRow(account)}
    where exists (
      select from ${errorGroups} where fingerprint = ${fingerprint}
    ) or (
      select count(*) from ${errorGroups}
      where source = ${source} and ${isOnDayOf(report.at, sql`first_seen_at`)}
    ) < ${NEW_GROUPS_PER_DAY}
    on conflict (fingerprint) do update set
      last_seen_at = greatest(${errorGroups.lastSeenAt}, excluded.last_seen_at)
    returning id
  `);
  return rows[0]?.id;
}

// The lock keeps the grimoire until the row is saved, because the row can't
// point to one that just went.
function openGrimoire(
  account: UserId | undefined,
  id: GrimoireId | undefined,
): SQL {
  if (account === undefined || id === undefined) {
    return sql`null::uuid`;
  }
  return sql`(select ${grimoires.id} from ${grimoires}
    where ${and(eq(grimoires.id, id), grimoireOpenTo(account))}
    for key share)`;
}

// A tab keeps its ID when someone signs in or out, so the ID would link an
// error from a signed-out visitor to an account's page views.
function pageLoadOf({ account, pageLoadId }: ErrorReport): string | null {
  return account === undefined ? null : (pageLoadId ?? null);
}

function jsonOf(value: object | undefined): SQL {
  return sql`${value === undefined ? null : JSON.stringify(value)}::jsonb`;
}

async function insertEvent(
  tx: Transaction,
  group: string,
  { report, count }: CountedReport,
): Promise<void> {
  const { account, facts, breadcrumbs } = report;
  await tx.execute(sql`
    with today as (
      select id, at from ${errorEvents}
      where group_id = ${group} and ${isFrom(account)}
        and ${isOnDayOf(report.at, sql`at`)}
      order by at desc
      limit ${ROWS_PER_DAY}
    ),
    repeated as (
      update ${errorEvents} set count = ${errorEvents.count} + ${count}::integer
      where id = (select id from today order by at desc limit 1)
        and (select count(*) from today) >= ${ROWS_PER_DAY}
    )
    insert into ${errorEvents} (
      group_id, at, user_id, grimoire_id, page_load_id, route, digest, release,
      browser, device, count, stack, details, breadcrumbs
    )
    select ${group}, ${databaseInstant(report.at)}, account.id,
      ${openGrimoire(account, report.grimoireId)},
      ${pageLoadOf(report)}::uuid, ${report.route ?? null},
      ${DIGEST.exec(report.digest ?? "")?.[0] ?? null},
      ${readReleaseIfSet() ?? null}, ${report.browser ?? null},
      ${report.device ?? null}, ${count}::integer, ${facts.stack ?? null},
      ${jsonOf(facts.details)},
      case when account.is_on then ${jsonOf(breadcrumbs)} end
    from ${accountRow(account)}
    where (select count(*) from today) < ${ROWS_PER_DAY}
  `);
}

// Every save takes its groups in the same order, so two saves can't deadlock.
async function insertErrors(
  tx: Transaction,
  reports: readonly CountedReport[],
): Promise<void> {
  const [first, ...rest] = reports;
  if (first === undefined) {
    return;
  }
  const group = await saveGroup(tx, first);
  if (group !== undefined) {
    await insertEvent(tx, group, first);
  }
  await insertErrors(tx, rest);
}

export type { CountedReport, ErrorReport };
export { insertErrors };
