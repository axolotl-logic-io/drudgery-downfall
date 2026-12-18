import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { essayNotes } from "@/server/infrastructure/db/tables/essays.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { essayScope } from "@/server/reads/essays/essay-reads.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { UserId } from "@/shared/domain/ids.ts";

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

export { saveEssayNote };
