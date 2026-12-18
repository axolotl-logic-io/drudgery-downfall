import { and, asc, eq, sql } from "drizzle-orm";
import { grimoireOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { libraryPins } from "@/server/infrastructure/db/tables/library-pins.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { keepGrimoiresRead } from "@/server/reads/grimoires/grimoire-reads.ts";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID, type PassageId } from "@/shared/domain/passages/passage.ts";
import type { PassagePin } from "@/shared/domain/passages/passage-pin-layout.ts";

interface LibraryPin extends PassagePin<GrimoireId> {
  // null follows the grimoire's pinned passages. An empty selection shows none.
  readonly shownPassageIds: readonly PassageId[] | null;
}

// Reads the user's Active pins in order. Closed and Deleted grimoires keep
// their saved pins and reappear if reopened or restored. Explicit selections
// omit passages that have left the grimoire.
async function readLibraryPins(user: UserId): Promise<readonly LibraryPin[]> {
  "use cache";
  await keepGrimoiresRead(user);
  return await withAppErrors("readLibraryPins", async () => {
    const rows = await getDb()
      .select({
        id: libraryPins.questId,
        row: libraryPins.row,
        shownPassageIds: sql<unknown>`case when ${libraryPins.shownPassageIds} is not null then
          to_json(array(
            select selected.id
            from unnest(${libraryPins.shownPassageIds}) with ordinality as selected(id, position)
            join ${passages} on ${passages.id} = selected.id
            where ${passages.questId} = ${libraryPins.questId}
            order by selected.position
          ))
        end`,
      })
      .from(libraryPins)
      .innerJoin(quests, eq(quests.id, libraryPins.questId))
      .where(
        and(
          eq(libraryPins.userId, user),
          grimoireOpenTo(user),
          eq(quests.status, "active"),
        ),
      )
      .orderBy(asc(libraryPins.position));
    return rows.map(({ id, row, shownPassageIds }) => ({
      id: GRIMOIRE_ID.parse(id),
      row,
      shownPassageIds: PASSAGE_ID.array().nullable().parse(shownPassageIds),
    }));
  });
}

export type { LibraryPin };
export { readLibraryPins };
