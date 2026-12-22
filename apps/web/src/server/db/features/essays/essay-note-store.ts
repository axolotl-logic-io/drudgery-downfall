import { and, eq, inArray } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { UserId } from "@/domain/ids.ts";
import { essayScope } from "@/server/db/features/essays/essay-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { essayNotes } from "@/server/db/tables/essays.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// Adds a note when id is undefined, or replaces note id's text. Empty text
// deletes the note. Answers "missing" when the essay or the note to replace
// is gone; deleting a note that is already gone still counts as saved.
async function saveEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string | undefined,
  text: string,
): Promise<"saved" | "missing"> {
  const essay = getDb()
    .select({ id: passages.id })
    .from(passages)
    .where(essayScope(user, address));
  const outcome = await withAppErrors(
    "saveEssayNote",
    async (): Promise<"saved" | "missing"> => {
      if (id === undefined) {
        const [found] = await essay;
        if (found === undefined) {
          return "missing";
        }
        await getDb().insert(essayNotes).values({ essayId: found.id, text });
        return "saved";
      }
      const note = and(
        eq(essayNotes.id, id),
        inArray(essayNotes.essayId, essay),
      );
      if (text === "") {
        await getDb().delete(essayNotes).where(note);
        return "saved";
      }
      const rows = await getDb()
        .update(essayNotes)
        .set({ text })
        .where(note)
        .returning({ id: essayNotes.id });
      if (rows.length === 0) {
        return "missing";
      }
      return "saved";
    },
  );
  if (outcome === "saved") {
    expireReads({ quests: [address.questId] });
  }
  return outcome;
}

export { saveEssayNote };
