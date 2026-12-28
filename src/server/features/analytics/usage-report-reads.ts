import { type SQL, sql } from "drizzle-orm";
import type {
  ActionUse,
  ActiveAccounts,
  MonsterFights,
  PageUse,
  UseReport,
} from "@/domain/features/analytics/reports.ts";
import {
  COUNTED_ROWS,
  IS_USE,
} from "@/server/features/analytics/counted-rows.ts";
import {
  type ReportOptions,
  type ReportWindow,
  readReport,
  reportWindow,
  startsOn,
} from "@/server/features/analytics/report-window.ts";
import {
  actionEvents,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { utcDate } from "@/shared/utc-date.ts";

interface UseWindow extends ReportWindow {
  readonly options: ReportOptions;
}

const AT: SQL = sql`saved.at`;

// The newest day, week, or month comes first.
function activeAccounts({ isIncluded, options }: UseWindow): SQL {
  return sql`
    select ${startsOn(AT, options)} as "startsOn",
      count(distinct user_id)::integer as accounts
    from ${COUNTED_ROWS} as saved
    where ${isIncluded} and ${IS_USE}
    group by 1
    order by 1 desc
  `;
}

function actionUse({ isIncluded, options }: UseWindow): SQL {
  return sql`
    select ${startsOn(AT, options)} as "startsOn", action,
      coalesce(sum(count) filter (where outcome = 'saved'), 0)::integer as saved,
      coalesce(sum(count) filter (where outcome = 'refused'), 0)::integer
        as refused,
      coalesce(sum(count) filter (where outcome = 'failed'), 0)::integer
        as failed,
      coalesce(sum(count) filter (where outcome = 'abandoned'), 0)::integer
        as abandoned,
      count(distinct user_id)::integer as accounts
    from ${actionEvents} as saved
    where ${isIncluded}
    group by 1, action
    order by 1 desc, sum(count) desc, action
  `;
}

function pageUse({ isIncluded, options }: UseWindow): SQL {
  return sql`
    select ${startsOn(AT, options)} as "startsOn", route,
      count(*)::integer as views,
      count(distinct user_id)::integer as accounts
    from ${pageViews} as saved
    where ${isIncluded}
    group by 1, route
    order by 1 desc, views desc, route
  `;
}

// A row keeps showing the last fight after it ends, and an undo can start that
// fight again. So each fight's last row decides, and a fight that ended before
// the first day is left out. The time of a row is when its action started, so an
// action that ended the fight is as late as that end. A fight counts once, on the
// day of its last row.
function monsterFights({ from, isIncluded, options }: UseWindow): SQL {
  return sql`
    with saved as (
      select at, last_at, user_id, fight_id, monster, fight_state, fight_ended_at
      from ${actionEvents}
      union all
      select at, at, user_id, fight_id, monster, fight_state, fight_ended_at
      from ${pageViews}
    ),
    latest as (
      select distinct on (fight_id) at, user_id, monster, fight_state, fight_ended_at
      from saved
      where ${isIncluded} and fight_id is not null
      order by fight_id, greatest(last_at, fight_ended_at) desc
    )
    select ${startsOn(sql`latest.at`, options)} as "startsOn", monster,
      count(*)::integer as fights,
      (count(*) filter (where fight_state = 'slaying'))::integer as slain,
      (count(*) filter (where fight_state = 'defeated'))::integer as defeated,
      (count(*) filter (where fight_state = 'fled'))::integer as fled,
      count(distinct user_id)::integer as accounts
    from latest
    where fight_state = 'fighting' or fight_ended_at >= ${from}
    group by 1, monster
    order by 1 desc, fights desc, monster
  `;
}

function readUsageReport(options: ReportOptions): Promise<UseReport> {
  const window = { ...reportWindow(options), options };
  return readReport(async (tx) => {
    const active = await tx.execute<ActiveAccounts>(activeAccounts(window));
    const actions = await tx.execute<ActionUse>(actionUse(window));
    const pages = await tx.execute<PageUse>(pageUse(window));
    const fights = await tx.execute<MonsterFights>(monsterFights(window));
    return {
      since: utcDate(options.from),
      activeAccounts: active.rows,
      actions: actions.rows,
      pages: pages.rows,
      fights: fights.rows,
    };
  });
}

export { readUsageReport };
