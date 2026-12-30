import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { RemovedNote } from "@/domain/features/essays/essay-note.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { essayScope } from "@/server/features/essays/essay-scope.ts";
import { isRemovedNote, signRemovedNote } from "@/server/features/essays/removed-note.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireAfterWrite } from "@/server/shared/db/read-cache.ts";
import type { WriteResult } from "@/server/shared/db/save-change.ts";
import { essayNotes } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

function noteScope(user: UserId, address: EssayAddress, id: string): SQL | undefined {
  const essay = getDb().select({ id: passages.id }).from(passages).where(essayScope(user, address));
  return and(eq(essayNotes.id, id), inArray(essayNotes.essayId, essay));
}

async function addEssayNote(
  user: UserId,
  address: EssayAddress,
  text: string,
): Promise<WriteResult> {
  const db = getDb();
  const rows = await withAppErrors(
    "addEssayNote",
    () =>
      db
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
        .returning({ id: essayNotes.id }),
    user,
  );
  const result: WriteResult = { kind: rows.length === 0 ? "missing" : "saved" };
  expireAfterWrite(user, result, { grimoires: [address.grimoireId] });
  return result;
}

type NoteEdit = WriteResult | { readonly kind: "outdated"; readonly latest: string };

async function editEssayNote(
  user: UserId,
  address: EssayAddress,
  { id, opened, text }: { readonly id: string; readonly opened: string; readonly text: string },
): Promise<NoteEdit> {
  const result = await withAppErrors(
    "editEssayNote",
    async (): Promise<NoteEdit> => {
      const db = getDb();
      const note = noteScope(user, address, id);
      const rows = await db
        .update(essayNotes)
        .set({ text })
        .where(and(note, inArray(essayNotes.text, [opened, text])))
        .returning({ id: essayNotes.id });
      if (rows.length > 0) {
        return { kind: "saved" };
      }
      const [changed] = await db.select({ latest: essayNotes.text }).from(essayNotes).where(note);
      return changed === undefined ? { kind: "missing" } : { kind: "outdated", ...changed };
    },
    user,
  );
  expireAfterWrite(user, result, { grimoires: [address.grimoireId] });
  return result;
}

async function removeEssayNote(
  user: UserId,
  address: EssayAddress,
  id: string,
): Promise<{ readonly kind: "saved"; readonly undo: RemovedNote } | { readonly kind: "missing" }> {
  const [removed] = await withAppErrors(
    "removeEssayNote",
    () =>
      getDb()
        .delete(essayNotes)
        .where(noteScope(user, address, id))
        .returning({
          id: essayNotes.id,
          text: essayNotes.text,
          createdAt: sql<string>`${essayNotes.createdAt}::text`,
        }),
    user,
  );
  const result =
    removed === undefined
      ? ({ kind: "missing" } as const)
      : ({ kind: "saved", undo: signRemovedNote(user, address, removed) } as const);
  expireAfterWrite(user, result, { grimoires: [address.grimoireId] });
  return result;
}

async function restoreEssayNote(
  user: UserId,
  address: EssayAddress,
  note: RemovedNote,
): Promise<WriteResult> {
  let rows: readonly unknown[] = [];
  if (isRemovedNote(user, address, note)) {
    const db = getDb();
    rows = await withAppErrors(
      "restoreEssayNote",
      () =>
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
      user,
    );
  }
  const result: WriteResult = { kind: rows.length === 0 ? "missing" : "saved" };
  expireAfterWrite(user, result, { grimoires: [address.grimoireId] });
  return result;
}

export { addEssayNote, editEssayNote, removeEssayNote, restoreEssayNote };
