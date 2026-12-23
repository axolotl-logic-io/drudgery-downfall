// The notes that everyone in a quest may write on the references of its
// Zotero List passages. Each waits for the list's next sync
// (zotero-sync-writes.ts), which sends it to Zotero.

import { and, eq, sql } from "drizzle-orm";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { NOTE_TEXT } from "@/domain/features/notes/plain-note.ts";
import type { ZoteroNoteId } from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  editReference,
  type LockedReference,
  type ReferenceAddress,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { zoteroNoteOpenTo } from "@/server/shared/db/owner-scope.ts";
import { zoteroNotes } from "@/server/shared/db/tables/zotero.ts";

// Saves user's text as a note on the reference, waiting for the owner's
// next sync: a new note, or the note given. A note back to the text Zotero
// has leaves nothing waiting. "closed" when the list's collection can't be
// reached; "formatted" when the note has formatting, to edit in Zotero.
async function saveZoteroNote(
  user: UserId,
  address: ReferenceAddress & { readonly noteId?: ZoteroNoteId | undefined },
  draft: string,
): Promise<"saved" | "missing" | "closed" | "formatted"> {
  const text = NOTE_TEXT.safeParse(draft).data;
  if (text === undefined) {
    throw new RangeError(
      `A note holds 1 to ${formatCount(NOTE_MAX)} characters`,
    );
  }
  const { questId, listId, noteId } = address;
  return await editReference(
    "saveZoteroNote",
    user,
    address,
    async (
      tx: Transaction,
      { reference, zotero }: LockedReference,
    ): Promise<"saved" | "missing" | "closed" | "formatted"> => {
      if (zotero.unavailable !== null) {
        return "closed";
      }
      const { itemKey } = reference;
      if (noteId === undefined) {
        const place = tx
          .select({
            next: sql`coalesce(max(${zoteroNotes.position}), -1) + 1`,
          })
          .from(zoteroNotes)
          .where(
            and(
              eq(zoteroNotes.listId, listId),
              eq(zoteroNotes.itemKey, itemKey),
              zoteroNoteOpenTo(user),
            ),
          );
        await tx.insert(zoteroNotes).values({
          questId,
          listId,
          itemKey,
          position: sql`(${place})`,
          text: "",
          plain: true,
          pending: text,
          revision: 1,
          writtenBy: user,
        });
        return "saved";
      }
      const its = and(
        eq(zoteroNotes.id, noteId),
        eq(zoteroNotes.listId, listId),
        eq(zoteroNotes.itemKey, itemKey),
        zoteroNoteOpenTo(user),
      );
      const saved = tx.$with("saved").as(
        tx
          .update(zoteroNotes)
          .set({
            pending: sql`case when ${zoteroNotes.noteKey} is null or ${zoteroNotes.text} <> ${text} then ${text} end`,
            revision: sql`${zoteroNotes.revision} + 1`,
            writtenBy: user,
          })
          .where(and(its, zoteroNotes.plain))
          .returning({ id: zoteroNotes.id }),
      );
      const [note] = await tx
        .with(saved)
        .select({ plain: zoteroNotes.plain, savedId: saved.id })
        .from(zoteroNotes)
        .leftJoin(saved, eq(saved.id, zoteroNotes.id))
        .where(its);
      if (note === undefined) {
        return "missing";
      }
      if (note.savedId !== null) {
        return "saved";
      }
      // A plain note that this write couldn't save went while it waited: its
      // owner discarded it.
      if (note.plain) {
        return "missing";
      }
      return "formatted";
    },
  );
}

export { saveZoteroNote };
