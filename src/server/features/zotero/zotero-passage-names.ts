// The names that a write to a Zotero List passage checks inside its own
// statement, once it holds the grimoire.

import { and, eq, ne, type SQLWrapper, sql } from "drizzle-orm";
import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import {
  passageNameKey,
  passages,
} from "@/server/shared/db/tables/passages.ts";

type NameConflict = Omit<PassageNameConflict, "kind">;

// The query for the passage of the grimoire, other than except, that has the
// name already. Its one row has a NameConflict's fields.
function nameConflict(
  tx: Transaction,
  grimoireId: GrimoireId,
  name: string,
  except?: PassageId,
): SQLWrapper {
  const otherPassage: ReturnType<typeof ne> | undefined =
    except === undefined ? undefined : ne(passages.id, except);
  return tx
    .select({
      grimoireName: sql`${grimoires.name}`.as("grimoireName"),
      passageName: sql`${passages.name}`.as("passageName"),
    })
    .from(passages)
    .innerJoin(grimoires, eq(grimoires.id, passages.grimoireId))
    .where(
      and(
        eq(passages.grimoireId, grimoireId),
        eq(passageNameKey(passages.name), passageNameKey(name)),
        otherPassage,
      ),
    );
}

export type { NameConflict };
export { nameConflict };
