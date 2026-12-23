import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { RemovedNote } from "@/domain/features/essays/essay-note.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { essayScope } from "@/server/features/essays/essay-scope.ts";
import {
  isRemovedNote,
  signRemovedNote,
} from "@/server/features/essays/removed-note.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { essayNotes } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// Note id of the essay at address, when the essay is open to user.
function noteScope(
  user: UserId,
  address: EssayAddress,
  id: string,
): SQL | undefined {
  const essay = getDb()
    .select({ id: passages.id })
    .from(passages)
    .where(essayScope(user, address));
  return and(eq(essayNotes.id, id), inArray(essayNotes.essayId, essay));
}

// Adds a note when id is undefined, or replaces note id's text. Answers
// "missing" when the essay or note id is gone, or not open to the user.
async function saveEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string | undefined,
  text: string,
): Promise<"saved" | "missing"> {
  const db = getDb();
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
        .returning({ id: essayNotes.id });
    }
    return await db
      .update(essayNotes)
      .set({ text })
      .where(noteScope(user, address, id))
      .returning({ id: essayNotes.id });
  });
  if (rows.length === 0) {
    // The user's reads stay as they are, because a new page would close the
    // field with the text that the user is still writing.
    return "missing";
  }
  expireReads({ grimoires: [address.grimoireId] });
  return "saved";
}

// Removes note id, and answers with what Undo needs to restore it.
async function removeEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string,
): Promise<RemovedNote | "missing"> {
  const [removed] = await withAppErrors("removeEssayNote", () =>
    getDb()
      .delete(essayNotes)
      .where(noteScope(user, address, id))
      .returning({
        id: essayNotes.id,
        text: essayNotes.text,
        createdAt: sql<string>`${essayNotes.createdAt}::text`,
      }),
  );
  if (removed === undefined) {
    // The page still shows a note that is gone already, so the user's own
    // reads expire.
    expireReads({ accounts: [user] });
    return "missing";
  }
  expireReads({ grimoires: [address.grimoireId] });
  return await signRemovedNote(user, address, removed);
}

// Puts back a note that this user removed, with its id and date. A second
// Undo finds the note there and leaves it as it is.
async function restoreEssayNote(
  user: UserId,
  address: EssayAddress,
  note: RemovedNote,
): Promise<"saved" | "missing"> {
  let rows: readonly unknown[] = [];
  if (await isRemovedNote(user, address, note)) {
    const db = getDb();
    rows = await withAppErrors("restoreEssayNote", () =>
      db
        .insert(essayNotes)
        .select(
          db
            .select({
              id: sql`${note.id}::uuid`.as("id"),
              essayId: passages.id,
              text: sql`${note.text}::text`.as("text"),
              createdAt: sql`${note.createdAt}::timestamptz`.as("created_at"),
            })
            .from(passages)
            .where(essayScope(user, address)),
        )
        .onConflictDoUpdate({
          target: essayNotes.id,
          set: { id: sql`excluded.id` },
          setWhere: sql`${essayNotes.essayId} = excluded.essay_id`,
        })
        .returning({ id: essayNotes.id }),
    );
  }
  if (rows.length === 0) {
    expireReads({ accounts: [user] });
    return "missing";
  }
  expireReads({ grimoires: [address.grimoireId] });
  return "saved";
}

export { removeEssayNote, restoreEssayNote, saveEssayNote };
