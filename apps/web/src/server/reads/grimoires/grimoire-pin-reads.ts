import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { keepGrimoiresRead } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import { grimoireOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { grimoirePins } from "@/server/infrastructure/db/tables/grimoire-pins.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { GrimoirePin } from "@/shared/contracts/grimoires/grimoire-pin.ts";
import { GRIMOIRE_ID, type UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";

// Reads the user's Active pins in order. Closed and Deleted grimoires keep
// their saved pins and reappear if reopened or restored. Explicit selections
// omit passages that have left the grimoire.
async function readGrimoirePins(user: UserId): Promise<readonly GrimoirePin[]> {
  "use cache";
  await keepGrimoiresRead(user);
  return await withAppErrors("readGrimoirePins", async () => {
    const rows = await getDb()
      .select({
        id: grimoirePins.questId,
        row: grimoirePins.row,
        shownPassageIds: sql<unknown>`case when ${grimoirePins.shownPassageIds} is not null then
          to_json(array(
            select selected.id
            from unnest(${grimoirePins.shownPassageIds}) with ordinality as selected(id, position)
            join ${passages} on ${passages.id} = selected.id
            where ${passages.questId} = ${grimoirePins.questId}
            order by selected.position
          ))
        end`,
      })
      .from(grimoirePins)
      .innerJoin(quests, eq(quests.id, grimoirePins.questId))
      .where(
        and(
          eq(grimoirePins.userId, user),
          grimoireOpenTo(user),
          eq(quests.status, "active"),
        ),
      )
      .orderBy(asc(grimoirePins.position));
    return rows.map(({ id, row, shownPassageIds }) => ({
      id: GRIMOIRE_ID.parse(id),
      row,
      shownPassageIds: PASSAGE_ID.array().nullable().parse(shownPassageIds),
    }));
  });
}

export { readGrimoirePins };
