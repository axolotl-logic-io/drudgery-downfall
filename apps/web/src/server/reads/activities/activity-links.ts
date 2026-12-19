import { and, eq, inArray, type SQL } from "drizzle-orm";
import type { getDb, Transaction } from "@/server/infrastructure/db/client.ts";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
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

// An editor can add or remove links to task passages they can see. Preserve
// existing links outside their view.
async function editActivityLinks(
  db: Db,
  user: UserId,
  requested: readonly string[],
  existing: readonly string[] = [],
): Promise<string[] | undefined> {
  const open = await openPassageIds(db, user, [
    ...new Set([...requested, ...existing]),
  ]);
  if (!requested.every((id) => open.has(id))) {
    return undefined;
  }
  return [...requested, ...existing.filter((id) => !open.has(id))];
}

export { activeTaskPassage, editActivityLinks };
