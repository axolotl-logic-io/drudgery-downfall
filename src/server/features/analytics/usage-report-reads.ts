import { type SQL, sql } from "drizzle-orm";
import {
  COUNTED_ROWS,
  IS_USE,
} from "#src/server/features/analytics/counted-rows.ts";
import {
  type ReportOptions,
  type ReportWindow,
  readReport,
  reportWindow,
} from "#src/server/features/analytics/report-window.ts";
import {
  actionEvents,
  pageViews,
} from "#src/server/shared/db/tables/usage-events.ts";

interface ActionUse extends Record<string, unknown> {
  readonly action: string;
  readonly saved: number;
  readonly refused: number;
  readonly failed: number;
  readonly abandoned: number;
  readonly accounts: number;
}

interface PageUse extends Record<string, unknown> {
  readonly route: string;
  readonly views: number;
  readonly accounts: number;
}

interface MonsterFights extends Record<string, unknown> {
  readonly monster: string;
  readonly fights: number;
  readonly slain: number;
  readonly defeated: number;
  readonly fled: number;
  readonly accounts: number;
}

interface UsageReport {
  readonly activeAccounts: number;
  readonly actions: readonly ActionUse[];
  readonly pages: readonly PageUse[];
  readonly fights: readonly MonsterFights[];
}

function activeAccounts({ isIncluded }: ReportWindow): SQL {
  return sql`
    select count(distinct user_id)::integer as "activeAccounts"
    from ${COUNTED_ROWS} as saved
    where ${isIncluded} and ${IS_USE}
  `;
}

function actionUse({ isIncluded }: ReportWindow): SQL {
  return sql`
    select action,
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
    group by action
    order by sum(count) desc, action
  `;
}

function pageUse({ isIncluded }: ReportWindow): SQL {
  return sql`
    select route, count(*)::integer as views,
      count(distinct user_id)::integer as accounts
    from ${pageViews} as saved
    where ${isIncluded}
    group by route
    order by views desc, route
  `;
}

// A row keeps showing the last fight after it ends, and an undo can start that
// fight again. So each fight's last row decides, and a fight that ended before
// the first day is left out. The time of a row is when its action started, so an
// action that ended the fight is as late as that end.
function monsterFights({ from, isIncluded }: ReportWindow): SQL {
  return sql`
    with saved as (
      select at, last_at, user_id, fight_id, monster, fight_state, fight_ended_at
      from ${actionEvents}
      union all
      select at, at, user_id, fight_id, monster, fight_state, fight_ended_at
      from ${pageViews}
    ),
    latest as (
      select distinct on (fight_id) user_id, monster, fight_state, fight_ended_at
      from saved
      where ${isIncluded} and fight_id is not null
      order by fight_id, greatest(last_at, fight_ended_at) desc
    )
    select monster, count(*)::integer as fights,
      (count(*) filter (where fight_state = 'slaying'))::integer as slain,
      (count(*) filter (where fight_state = 'defeated'))::integer as defeated,
      (count(*) filter (where fight_state = 'fled'))::integer as fled,
      count(distinct user_id)::integer as accounts
    from latest
    where fight_state = 'fighting' or fight_ended_at >= ${from}
    group by monster
    order by fights desc, monster
  `;
}

function readUsageReport(options: ReportOptions): Promise<UsageReport> {
  const window = reportWindow(options);
  return readReport(async (tx) => {
    const active = await tx.execute<{ readonly activeAccounts: number }>(
      activeAccounts(window),
    );
    const actions = await tx.execute<ActionUse>(actionUse(window));
    const pages = await tx.execute<PageUse>(pageUse(window));
    const fights = await tx.execute<MonsterFights>(monsterFights(window));
    return {
      activeAccounts: active.rows[0]?.activeAccounts ?? 0,
      actions: actions.rows,
      pages: pages.rows,
      fights: fights.rows,
    };
  });
}

export type { UsageReport };
export { readUsageReport };
