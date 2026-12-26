import { inArray } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";

const madeGroups: string[] = [];

async function saveErrorGroup(): Promise<string> {
  const id = crypto.randomUUID();
  await getDb()
    .insert(errorGroups)
    .values({
      id,
      fingerprint: `fingerprint-${id}`,
      source: "server",
      name: "DrizzleQueryError",
      operation: "readHome",
      message: "Failed query",
      firstSeenAt: new Date("2026-04-01T08:00:00Z"),
      lastSeenAt: new Date("2026-06-09T08:00:00Z"),
    });
  madeGroups.push(id);
  return id;
}

async function deleteErrorGroups(): Promise<void> {
  await getDb()
    .delete(errorGroups)
    .where(inArray(errorGroups.id, madeGroups.splice(0)));
}

const ERROR_DETAILS = {
  digest: "database-query-failed",
  stack: "at readHome (src/server/features/home/home-reads.ts:12:3)",
  details: { query: "select $1", code: "57014" },
  breadcrumbs: [{ at: "2026-06-09T07:59:58Z", kind: "page", route: "/home" }],
  browser: "Firefox 140",
  device: "desktop",
  route: "/home",
  count: 3,
} as const;

function saveError(
  groupId: string,
  userId: UserId | undefined,
): Promise<unknown> {
  return getDb()
    .insert(errorEvents)
    .values({ groupId, userId, ...ERROR_DETAILS });
}

async function saveAnalyticsRows(
  userId: UserId,
  groupId: string,
): Promise<void> {
  const pageLoadId = crypto.randomUUID();
  await getDb()
    .insert(actionEvents)
    .values({
      userId,
      source: "server",
      action: "task.check-off",
      outcome: "saved",
      durationMs: 41,
      release: "abc1234",
      combineKey: `combine-${userId}`,
      monster: "gnome",
      monsterHealth: 12.5,
      playerHealth: 90,
      fightState: "fighting",
    });
  await getDb()
    .insert(pageViews)
    .values({ userId, pageLoadId, route: "/settings", device: "phone" });
  await getDb().insert(pageSpeeds).values({
    userId,
    pageLoadId,
    route: "/settings",
    device: "phone",
    metric: "LCP",
    value: 1234.5,
  });
  await saveError(groupId, userId);
}

export {
  deleteErrorGroups,
  ERROR_DETAILS,
  saveAnalyticsRows,
  saveError,
  saveErrorGroup,
};
