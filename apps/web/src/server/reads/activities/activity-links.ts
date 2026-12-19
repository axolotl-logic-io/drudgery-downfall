import { and, eq, inArray, type SQL } from "drizzle-orm";
import type { getDb, Transaction } from "@/server/infrastructure/db/client.ts";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import {
  passages,
  spells,
} from "@/server/infrastructure/db/tables/passages.ts";
import type { ActivityRequest } from "@/shared/domain/activities/activity-plan.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// A task passage open to the user in one of their Active grimoires, which
// an activity can link.
function activeTaskPassage(user: UserId): SQL | undefined {
  return and(
    passageOpenTo(user),
    eq(quests.status, "active"),
    eq(passages.type, "task"),
  );
}

type Db = Transaction | ReturnType<typeof getDb>;

async function openPassageIds(
  db: Db,
  user: UserId,
  ids: readonly string[],
): Promise<ReadonlySet<string>> {
  if (ids.length === 0) {
    return new Set();
  }
  const rows = await db
    .select({ id: passages.id })
    .from(passages)
    .innerJoin(quests, eq(quests.id, passages.questId))
    .where(and(inArray(passages.id, [...ids]), activeTaskPassage(user)));
  return new Set(rows.map(({ id }) => id));
}

async function openTaskIds(
  db: Db,
  user: UserId,
  ids: readonly string[],
): Promise<ReadonlySet<string>> {
  if (ids.length === 0) {
    return new Set();
  }
  const rows = await db
    .select({ id: spells.id })
    .from(spells)
    .innerJoin(passages, eq(passages.id, spells.listId))
    .innerJoin(quests, eq(quests.id, passages.questId))
    .where(and(inArray(spells.id, [...ids]), activeTaskPassage(user)));
  return new Set(rows.map(({ id }) => id));
}

type Links = Pick<ActivityRequest, "passageIds" | "taskIds">;

// An editor can add or remove links to work they can see. Keep any existing
// links outside their view so a member doesn't erase another member's work.
async function editActivityLinks(
  db: Db,
  user: UserId,
  requested: Links,
  existing?: Links,
): Promise<Links | undefined> {
  const priorPassages = existing?.passageIds ?? [];
  const priorTasks = existing?.taskIds ?? [];
  const [openPassages, openTasks] = await Promise.all([
    openPassageIds(db, user, [
      ...new Set([...requested.passageIds, ...priorPassages]),
    ]),
    openTaskIds(db, user, [...new Set([...requested.taskIds, ...priorTasks])]),
  ]);
  if (
    !(
      requested.passageIds.every((id) => openPassages.has(id)) &&
      requested.taskIds.every((id) => openTasks.has(id))
    )
  ) {
    return undefined;
  }
  return {
    passageIds: [
      ...requested.passageIds,
      ...priorPassages.filter((id) => !openPassages.has(id)),
    ],
    taskIds: [
      ...requested.taskIds,
      ...priorTasks.filter((id) => !openTasks.has(id)),
    ],
  };
}

export { activeTaskPassage, editActivityLinks };
