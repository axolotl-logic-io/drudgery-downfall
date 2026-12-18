import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { essayNotes } from "@/server/infrastructure/db/tables/essays.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { keepGrimoireRead } from "@/server/reads/grimoires/grimoire-reads.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import { type EssayAddress, essayScope } from "./essay-store.ts";

interface EssayNote {
  readonly id: string;
  readonly text: string;
  readonly createdAt: Date;
}

// The essay's notes, newest first, or none when the essay isn't open to user.
async function readEssayNotes(
  user: UserId,
  address: EssayAddress,
): Promise<EssayNote[]> {
  "use cache";
  keepGrimoireRead(user, address.questId);
  return await withAppErrors("readEssayNotes", () =>
    getDb()
      .select({
        id: essayNotes.id,
        text: essayNotes.text,
        createdAt: essayNotes.createdAt,
      })
      .from(essayNotes)
      .innerJoin(passages, eq(passages.id, essayNotes.essayId))
      .where(essayScope(user, address))
      .orderBy(desc(essayNotes.createdAt), desc(essayNotes.id)),
  );
}

// Adds a note when id is undefined, or replaces note id's text. Empty text
// deletes the note. Returns false when the essay or the note is gone.
async function saveEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string | undefined,
  text: string,
): Promise<boolean> {
  const essay = getDb()
    .select({ id: passages.id })
    .from(passages)
    .where(essayScope(user, address));
  const saved = await withAppErrors("saveEssayNote", async () => {
    if (id === undefined) {
      const [found] = await essay;
      if (found !== undefined) {
        await getDb().insert(essayNotes).values({ essayId: found.id, text });
      }
      return found !== undefined;
    }
    const note = and(eq(essayNotes.id, id), inArray(essayNotes.essayId, essay));
    if (text === "") {
      await getDb().delete(essayNotes).where(note);
      return true;
    }
    const rows = await getDb()
      .update(essayNotes)
      .set({ text })
      .where(note)
      .returning({ id: essayNotes.id });
    return rows.length > 0;
  });
  if (saved) {
    expireReads({ quests: [address.questId] });
  }
  return saved;
}

export type { EssayNote };
export { readEssayNotes, saveEssayNote };
