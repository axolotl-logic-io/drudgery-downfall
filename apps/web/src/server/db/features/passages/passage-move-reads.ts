// The quests a list item can be added or moved to, with their lists that hold
// items. The move dialogs and Quick Add share one kept read of every quest
// open to the user, and each picks the ones it offers.
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { MoveGrimoire } from "@/domain/passages/move-choices.ts";
import { LIST_PASSAGE_KIND, type Passage } from "@/domain/passages/passage.ts";
import {
  SHARING_COLUMNS,
  sharingOf,
} from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { toPassage } from "@/server/db/features/passages/passage-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// Every quest open to the user, whatever its status, newest first. It reads
// all of them, so the quests it finds are the ones it is tagged with.
async function readPassageGrimoires(
  user: UserId,
): Promise<readonly MoveGrimoire[]> {
  "use cache";
  const rows = await withAppErrors("readPassageGrimoires", () =>
    getDb()
      .select({
        id: quests.id,
        name: quests.name,
        active: sql<boolean>`${quests.status} = 'active'`,
        nextTaskNumber: quests.nextTaskNumber,
        list: passages,
        ...SHARING_COLUMNS,
      })
      .from(quests)
      .leftJoin(
        passages,
        and(
          eq(passages.questId, quests.id),
          inArray(passages.type, LIST_PASSAGE_KIND.options),
        ),
      )
      .where(grimoireOpenTo(user))
      .orderBy(desc(quests.createdAt), asc(quests.id), asc(passages.position)),
  );
  const grouped = new Map<GrimoireId, MoveGrimoire & { passages: Passage[] }>();
  for (const row of rows) {
    const { id, list, active, name, nextTaskNumber } = row;
    const questId = parseGrimoireId(id);
    if (questId === undefined) {
      continue;
    }
    const choice = grouped.get(questId) ?? {
      active,
      name,
      nextTaskNumber,
      sharing: sharingOf(user, row),
      id: questId,
      passages: [],
    };
    if (list !== null) {
      choice.passages.push(toPassage(list));
    }
    grouped.set(questId, choice);
  }
  keepRead(user, [...grouped.keys()]);
  return [...grouped.values()];
}

// The user's Active quests.
async function readActiveGrimoires(user: UserId): Promise<MoveGrimoire[]> {
  return (await readPassageGrimoires(user)).filter(({ active }) => active);
}

// The user's Active quests and the current one, whatever its status.
async function readMoveGrimoires(
  user: UserId,
  current: GrimoireId,
): Promise<MoveGrimoire[]> {
  return (await readPassageGrimoires(user)).filter(
    ({ id, active }) => active || id === current,
  );
}

export { readActiveGrimoires, readMoveGrimoires };
