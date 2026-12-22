import { desc, eq } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { EssayNote } from "@/domain/essays/essay-note.ts";
import type { UserId } from "@/domain/ids.ts";
import { essayScope } from "@/server/db/features/essays/essay-scope.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepGrimoireRead } from "@/server/db/shared/grimoire-read-cache.ts";
import { essayNotes } from "@/server/db/tables/essays.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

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

export { readEssayNotes };
