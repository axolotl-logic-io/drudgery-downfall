import { sql } from "drizzle-orm";
import type {
  ErrorOccurrence,
  ErrorReport,
} from "@/domain/features/analytics/reports.ts";
import { readReport } from "@/server/features/analytics/report-window.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const OCCURRENCES_SHOWN = 5;

async function latestOccurrences(
  tx: Transaction,
  id: string,
): Promise<ErrorOccurrence[]> {
  const { rows } = await tx.execute<ErrorOccurrence>(sql`
    select to_json(events.at) #>> '{}' as at, events.user_id as "userId",
      coalesce(accounts.is_test_account, false) as "isTestAccount",
      events.route, events.release, events.browser, events.device,
      events.digest, events.count, events.stack, events.details,
      events.breadcrumbs
    from ${errorEvents} as events
    left join ${users} as accounts on accounts.id = events.user_id
    where events.group_id = ${id}::uuid
    order by events.at desc, events.id
    limit ${OCCURRENCES_SHOWN}
  `);
  return rows;
}

/** Reads one problem, with its latest occurrences in full. */
function readErrorGroup(id: string): Promise<ErrorReport | undefined> {
  return withAppErrors("readErrorGroup", () =>
    readReport(async (tx) => {
      const groups = await tx.execute<Omit<ErrorReport, "latest">>(sql`
        select groups.id, groups.name, groups.operation, groups.source,
          groups.message,
          to_json(groups.first_seen_at) #>> '{}' as "firstSeenAt",
          to_json(groups.last_seen_at) #>> '{}' as "lastSeenAt",
          coalesce(sum(events.count), 0)::integer as count,
          count(distinct events.user_id)::integer as accounts
        from ${errorGroups} as groups
        left join ${errorEvents} as events on events.group_id = groups.id
        where groups.id = ${id}::uuid
        group by groups.id
      `);
      const [group] = groups.rows;
      return group === undefined
        ? undefined
        : { ...group, latest: await latestOccurrences(tx, id) };
    }),
  );
}

export { readErrorGroup };
