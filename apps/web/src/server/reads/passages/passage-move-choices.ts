import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { keepGrimoiresRead } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import { grimoireOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import {
  SHARING_COLUMNS,
  sharingOf,
} from "@/server/reads/grimoires/grimoire-sharing.ts";
import { toPassage } from "@/server/reads/passages/passage-reads.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import {
  type GrimoireId,
  parseGrimoireId,
  type UserId,
} from "@/shared/domain/ids.ts";
import { LIST_PASSAGE_KIND } from "@/shared/domain/passages/passage.ts";

async function readMoveGrimoires(
  user: UserId,
  current: GrimoireId,
): Promise<MoveGrimoire[]> {
  "use cache";
  await keepGrimoiresRead(user);
  const rows = await getDb()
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
    .where(
      and(
        grimoireOpenTo(user),
        or(eq(quests.status, "active"), eq(quests.id, current)),
      ),
    )
    .orderBy(desc(quests.createdAt), asc(quests.id), asc(passages.position));
  const grouped = new Map<GrimoireId, MoveGrimoire & { passages: Passage[] }>();
  for (const row of rows) {
    const { id, list, active, name, nextTaskNumber } = row;
    const questId = parseGrimoireId(id);
    if (questId !== undefined) {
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
  }
  return [...grouped.values()];
}

export { readMoveGrimoires };
