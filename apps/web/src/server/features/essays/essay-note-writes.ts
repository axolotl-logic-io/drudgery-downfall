import { and, eq, inArray, sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { essayScope } from "@/server/features/essays/essay-scope.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { essayNotes } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// Adds a note when id is undefined, or replaces note id's text. Empty text
// deletes the note. Answers "missing" when the essay or note id is gone, or
// not open to the user.
async function saveEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string | undefined,
  text: string,
): Promise<"saved" | "missing"> {
  const db = getDb();
  const saved = { id: essayNotes.id };
  const rows = await withAppErrors("saveEssayNote", async () => {
    if (id === undefined) {
      return await db
        .insert(essayNotes)
        .select(
          db
            .select({
              id: sql`gen_random_uuid()`.as("id"),
              essayId: passages.id,
              text: sql`${text}::text`.as("text"),
              createdAt: sql`now()`.as("created_at"),
            })
            .from(passages)
            .where(essayScope(user, address)),
        )
        .returning(saved);
    }
    const essay = db
      .select({ id: passages.id })
      .from(passages)
      .where(essayScope(user, address));
    const note = and(eq(essayNotes.id, id), inArray(essayNotes.essayId, essay));
    if (text === "") {
      return await db.delete(essayNotes).where(note).returning(saved);
    }
    return await db
      .update(essayNotes)
      .set({ text })
      .where(note)
      .returning(saved);
  });
  if (rows.length === 0) {
    if (text === "") {
      // The note may be gone already, so the user's own reads expire to stop
      // showing it. After a refused edit they stay, to keep the text that
      // the user is still writing.
      expireReads({ accounts: [user] });
    }
    return "missing";
  }
  expireReads({ quests: [address.questId] });
  return "saved";
}

export { saveEssayNote };
