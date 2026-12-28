import { type SQL, sql } from "drizzle-orm";
import type {
  DeviceKind,
  SpeedMetric,
} from "@/domain/features/analytics/usage-event.ts";
import type {
  UsageItem,
  UsageReport,
} from "@/domain/features/analytics/usage-report.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type FightSnapshot,
  readFightSnapshot,
} from "@/server/features/analytics/fight-snapshot.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { usageWrite } from "@/server/shared/analytics/tracking-write.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { readReleaseIfSet } from "@/server/shared/env.ts";

interface Sender {
  readonly user: UserId;
  readonly device: DeviceKind;
  readonly now: Date;
}

interface Load extends Sender {
  readonly pageLoadId: string;
}

type Timed<Kind extends UsageItem["kind"]> = Extract<
  UsageItem,
  { readonly kind: Kind }
> & { readonly at: SQL };

interface SortedUsage {
  readonly views: readonly Timed<"view">[];
  readonly actions: readonly Timed<"action">[];
  readonly speeds: ReadonlyMap<SpeedMetric, Timed<"speed">>;
}

// One insert can't change the same row twice, so only the last value of each
// metric goes in.
function sortUsage({ entries }: UsageReport, now: Date): SortedUsage {
  const views: Timed<"view">[] = [];
  const actions: Timed<"action">[] = [];
  const speeds = new Map<SpeedMetric, Timed<"speed">>();
  for (const { item, msAgo } of entries) {
    const at = databaseInstant(new Date(now.getTime() - msAgo));
    if (item.kind === "view") {
      views.push({ ...item, at });
    } else if (item.kind === "action") {
      actions.push({ ...item, at });
    } else {
      speeds.set(item.metric, { ...item, at });
    }
  }
  return { views, actions, speeds };
}

const COMMA: SQL = sql`, `;

function listed(rows: readonly SQL[]): SQL {
  return sql`(values ${sql.join([...rows], COMMA)})`;
}

// The lock keeps the account until the rows are saved. If the account went
// first, nothing is saved.
function whereAllowed(user: UserId): SQL {
  return sql`where ${users.id} = ${user} and ${users.isAnalyticsOn}
    for key share of ${users}`;
}

// The browser can name any grimoire. One that this account can't open leaves
// the column empty. The lock keeps the grimoire until the row is saved.
function sentGrimoire(user: UserId): SQL {
  return sql`(select ${grimoires.id} from ${grimoires}
    where ${grimoires.id} = sent.grimoire_id and ${grimoireOpenTo(user)}
    for key share)`;
}

const FIGHT_COLUMNS: SQL = sql`fight_id, monster, monster_health,
  player_health, fight_state, fight_ended_at`;

// The fight can be gone by now.
function fightValues(fight: FightSnapshot): SQL {
  const endedAt = fight.fightEndedAt?.toISOString() ?? null;
  return sql`
    (select ${fightRecords.id} from ${fightRecords}
      where ${fightRecords.id} = ${fight.fightId}::uuid
      for key share),
    ${fight.monster}, ${fight.monsterHealth}::double precision,
    ${fight.playerHealth}::double precision, ${fight.fightState},
    ${endedAt}::timestamptz`;
}

async function insertViews(
  tx: Transaction,
  { user, device, pageLoadId }: Load,
  views: SortedUsage["views"],
  fight: FightSnapshot,
): Promise<void> {
  const sent = listed(
    views.map(
      ({ at, grimoireId, route }) =>
        sql`(${at}, ${grimoireId ?? null}::uuid, ${route}::text)`,
    ),
  );
  await tx.execute(sql`
    insert into ${pageViews} (
      at, page_load_id, user_id, grimoire_id, route, device, release,
      ${FIGHT_COLUMNS}
    )
    select sent.at, ${pageLoadId}::uuid, ${users.id}, ${sentGrimoire(user)},
      sent.route, ${device}, ${readReleaseIfSet() ?? null},
      ${fightValues(fight)}
    from ${users} cross join ${sent} as sent (at, grimoire_id, route)
    ${whereAllowed(user)}
  `);
}

async function insertAbandoned(
  tx: Transaction,
  user: UserId,
  actions: SortedUsage["actions"],
  fight: FightSnapshot,
): Promise<void> {
  const sent = listed(
    actions.map(
      ({ at, grimoireId, action }) =>
        sql`(${at}, ${grimoireId ?? null}::uuid, ${action}::text)`,
    ),
  );
  await tx.execute(sql`
    insert into ${actionEvents} (
      at, last_at, user_id, grimoire_id, source, action, outcome, release,
      ${FIGHT_COLUMNS}
    )
    select sent.at, sent.at, ${users.id}, ${sentGrimoire(user)}, 'browser',
      sent.action, 'abandoned', ${readReleaseIfSet() ?? null},
      ${fightValues(fight)}
    from ${users} cross join ${sent} as sent (at, grimoire_id, action)
    ${whereAllowed(user)}
  `);
}

async function saveSpeeds(
  tx: Transaction,
  { user, device, pageLoadId }: Load,
  speeds: SortedUsage["speeds"],
): Promise<void> {
  const sent = listed(
    [...speeds.values()].map(
      ({ at, route, metric, value }) =>
        sql`(${at}, ${route}::text, ${metric}::text, ${value}::double precision)`,
    ),
  );
  await tx.execute(sql`
    insert into ${pageSpeeds} (
      at, page_load_id, user_id, route, device, release, metric, value
    )
    select sent.at, ${pageLoadId}::uuid, ${users.id}, sent.route, ${device},
      ${readReleaseIfSet() ?? null}, sent.metric, sent.value
    from ${users} cross join ${sent} as sent (at, route, metric, value)
    ${whereAllowed(user)}
    on conflict (user_id, page_load_id, metric) do update set
      value = excluded.value
  `);
}

async function saveUsage(sender: Sender, report: UsageReport): Promise<void> {
  const { user, now } = sender;
  const load = { ...sender, pageLoadId: report.pageLoadId };
  const { views, actions, speeds } = sortUsage(report, now);
  if (speeds.size > 0) {
    await usageWrite("savePageSpeeds", (tx) => saveSpeeds(tx, load, speeds));
  }
  if (views.length === 0 && actions.length === 0) {
    return;
  }
  const fight = await readFightSnapshot(user);
  if (views.length > 0) {
    await usageWrite("savePageViews", (tx) =>
      insertViews(tx, load, views, fight),
    );
  }
  if (actions.length > 0) {
    await usageWrite("saveBrowserActions", (tx) =>
      insertAbandoned(tx, user, actions, fight),
    );
  }
}

function saveUsageLater(sender: Sender, report: UsageReport): void {
  saveLater(() => saveUsage(sender, report));
}

export { saveUsageLater };
