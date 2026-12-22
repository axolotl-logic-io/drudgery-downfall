import { and, eq, isNull } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/passages/passage.ts";
import { outlineNode } from "@/server/db/features/essays/essay-nodes.ts";
import { grimoireEssayScope } from "@/server/db/features/essays/essay-scope.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepGrimoireRead } from "@/server/db/shared/grimoire-read-cache.ts";
import { outlineNodes } from "@/server/db/tables/essays.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import {
  outlineBranch,
  outlineChildren,
  outlineSummary,
} from "@/shared/rules/essays/outline.ts";

type EssaySummary = ReturnType<typeof outlineSummary>;

// The summary of each of the quest's essays, by essay, those with an empty
// outline included.
async function readEssaySummaries(
  user: UserId,
  questId: GrimoireId,
): Promise<ReadonlyMap<PassageId, EssaySummary>> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors("readEssaySummaries", async () => {
    const rows = await getDb()
      .select({
        essayId: passages.id,
        node: {
          id: outlineNodes.id,
          parentId: outlineNodes.parentId,
          kind: outlineNodes.kind,
          name: outlineNodes.name,
          content: outlineNodes.content,
        },
      })
      .from(passages)
      .leftJoin(
        outlineNodes,
        and(
          eq(outlineNodes.essayId, passages.id),
          isNull(outlineNodes.removal),
        ),
      )
      .where(grimoireEssayScope(user, questId))
      .orderBy(outlineNodes.position);
    return new Map(
      Array.from(
        Map.groupBy(rows, ({ essayId }) => essayId),
        ([essayId, essayRows]) => {
          const nodes = essayRows.flatMap(({ node }) => {
            if (node === null) {
              return [];
            }
            return [outlineNode(node)];
          });
          return [
            PASSAGE_ID.parse(essayId),
            outlineSummary(outlineBranch(outlineChildren(nodes), null)),
          ];
        },
      ),
    );
  });
}

export { readEssaySummaries };
