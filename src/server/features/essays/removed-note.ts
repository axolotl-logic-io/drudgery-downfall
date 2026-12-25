// Signs a removed note, so that Undo accepts only what a removal answered.
// The browser holds the note until then, and without the signature it could
// ask for a note with any id or date.

import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { RemovedNote } from "@/domain/features/essays/essay-note.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  hexHmacSha256,
  isEqualInConstantTime,
} from "@/server/shared/crypto.ts";
import { readSessionSecret } from "@/server/shared/env.ts";

// Names what the signature is for, because other features sign with the same
// secret.
const LABEL = "drudgery-downfall removed essay note v1\n";

type UnsignedNote = Omit<RemovedNote, "signature">;

// The signature holds for one user, one essay and one note as it was.
function noteSignature(
  user: UserId,
  { grimoireId, essayId }: EssayAddress,
  { id, createdAt, text }: UnsignedNote,
): string {
  const signed = JSON.stringify([
    user,
    grimoireId,
    essayId,
    id,
    createdAt,
    text,
  ]);
  return hexHmacSha256(readSessionSecret(), LABEL + signed);
}

function signRemovedNote(
  user: UserId,
  address: EssayAddress,
  note: UnsignedNote,
): RemovedNote {
  return { ...note, signature: noteSignature(user, address, note) };
}

// Whether user removed this note from the essay at address.
function isRemovedNote(
  user: UserId,
  address: EssayAddress,
  note: RemovedNote,
): boolean {
  return isEqualInConstantTime(
    note.signature,
    noteSignature(user, address, note),
  );
}

export { isRemovedNote, signRemovedNote };
