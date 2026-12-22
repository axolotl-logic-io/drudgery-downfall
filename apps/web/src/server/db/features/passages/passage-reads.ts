// The reads of a quest's lists: the lists Overview and pages show, and the
// one a save or move starts from.
import { and, eq } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  PASSAGE_ID,
  PASSAGE_KIND,
  type Passage,
  type PassageId,
} from "@/domain/passages/passage.ts";
import { type Database, getDb } from "@/server/db/shared/client.ts";
import { keepGrimoireRead } from "@/server/db/shared/grimoire-read-cache.ts";
import { passageOpenTo } from "@/server/db/shared/owner-scope.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// A list, with its place among its quest's pinned lists while it is pinned.
interface PinnablePassage extends Passage {
  readonly pin?:
    | { readonly position: number; readonly row: number | null }
    | undefined;
}

function toPassage(row: typeof passages.$inferSelect): Passage {
  return {
    name: row.name,
    type: PASSAGE_KIND.parse(row.type),
    id: PASSAGE_ID.parse(row.id),
    position: row.position,
    version: row.version,
  };
}

function toPinnablePassage(row: typeof passages.$inferSelect): PinnablePassage {
  const passage = toPassage(row);
  if (row.pinnedPosition === null) {
    return passage;
  }
  return {
    ...passage,
    pin: { position: row.pinnedPosition, row: row.pinnedRow },
  };
}

async function readPassages(
  user: UserId,
  questId: GrimoireId,
): Promise<PinnablePassage[]> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors("readPassages", async () => {
    const rows = await getDb()
      .select()
      .from(passages)
      .where(and(eq(passages.questId, questId), passageOpenTo(user)))
      .orderBy(passages.position);
    return rows.map(toPinnablePassage);
  });
}

async function readGrimoirePassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Passage | undefined> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors("read quest list", () =>
    readPassage(getDb(), user, questId, listId),
  );
}

// The list in the quest when it is open to user, read from db, which may be
// a transaction.
async function readPassage(
  db: Database,
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Passage | undefined> {
  const [row] = await db
    .select()
    .from(passages)
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.id, listId),
        passageOpenTo(user),
      ),
    );
  if (row === undefined) {
    return undefined;
  }
  return toPassage(row);
}

export type { PinnablePassage };
export { readGrimoirePassage, readPassage, readPassages, toPassage };
