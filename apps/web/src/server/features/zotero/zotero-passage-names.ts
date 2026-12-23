// The names that a write to a Zotero List passage checks inside its own
// statement, once it holds the quest.

import { and, eq, ne, type SQLWrapper, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import {
  passageNameKey,
  passages,
} from "@/server/shared/db/tables/passages.ts";

interface NameConflict {
  readonly grimoireName: string;
  readonly passageName: string;
}

// The query for the passage of the quest, other than except, that has the
// name already. Its one row has a NameConflict's fields.
function nameConflict(
  tx: Transaction,
  questId: GrimoireId,
  name: string,
  except?: PassageId,
): SQLWrapper {
  let otherPassage: ReturnType<typeof ne> | undefined;
  if (except !== undefined) {
    otherPassage = ne(passages.id, except);
  }
  return tx
    .select({
      grimoireName: sql`${quests.name}`.as("grimoireName"),
      passageName: sql`${passages.name}`.as("passageName"),
    })
    .from(passages)
    .innerJoin(quests, eq(quests.id, passages.questId))
    .where(
      and(
        eq(passages.questId, questId),
        eq(passageNameKey(passages.name), passageNameKey(name)),
        otherPassage,
      ),
    );
}

export type { NameConflict };
export { nameConflict };
