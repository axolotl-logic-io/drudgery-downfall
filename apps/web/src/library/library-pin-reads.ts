import { and, asc, eq, sql } from "drizzle-orm";
import { questOpenTo } from "@/accounts/owner-scope.ts";
import { getDb } from "@/db/client.ts";
import { libraryPins } from "@/db/tables/library-pins.ts";
import { lists } from "@/db/tables/lists.ts";
import { quests } from "@/db/tables/quests.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import { QUEST_ID, type QuestId, type UserId } from "@/ids.ts";
import { LIST_ID, type ListId } from "@/lists/list.ts";
import type { ListPin } from "@/lists/list-pin-layout.ts";
import { keepQuestsRead } from "@/quests/quest-reads.ts";

interface LibraryPin extends ListPin<QuestId> {
  // null follows the grimoire's pinned passages. An empty selection shows none.
  readonly shownListIds: readonly ListId[] | null;
}

// Reads the user's Active pins in order. Closed and Deleted grimoires keep
// their saved pins and reappear if reopened or restored. Explicit selections
// omit passages that have left the grimoire.
async function readLibraryPins(user: UserId): Promise<readonly LibraryPin[]> {
  "use cache";
  await keepQuestsRead(user);
  return await withAppErrors("readLibraryPins", async () => {
    const rows = await getDb()
      .select({
        id: libraryPins.questId,
        row: libraryPins.row,
        shownListIds: sql<unknown>`case when ${libraryPins.shownListIds} is not null then
          to_json(array(
            select selected.id
            from unnest(${libraryPins.shownListIds}) with ordinality as selected(id, position)
            join ${lists} on ${lists.id} = selected.id
            where ${lists.questId} = ${libraryPins.questId}
            order by selected.position
          ))
        end`,
      })
      .from(libraryPins)
      .innerJoin(quests, eq(quests.id, libraryPins.questId))
      .where(
        and(
          eq(libraryPins.userId, user),
          questOpenTo(user),
          eq(quests.status, "active"),
        ),
      )
      .orderBy(asc(libraryPins.position));
    return rows.map(({ id, row, shownListIds }) => ({
      id: QUEST_ID.parse(id),
      row,
      shownListIds: LIST_ID.array().nullable().parse(shownListIds),
    }));
  });
}

export type { LibraryPin };
export { readLibraryPins };
