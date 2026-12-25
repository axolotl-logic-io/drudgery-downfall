// Undo of a passage's changes. It reverses a change from the inverse it left
// (src/server/features/passages/passage-inverse.ts), and can't itself be
// undone. It takes two statements: the locks, and then the reversal, which
// checks what it reverses.
import { and, eq, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  PASSAGE_INVERSE,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import { reversalOf } from "@/server/features/passages/reverse-task.ts";
import type {
  ChangeOf,
  RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockedGrimoires,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

interface LockedChange {
  readonly id: string;
  readonly inverse: unknown;
}

// Locks the acting account, the grimoire, the passage and the change. Undefined
// when the change is gone or its grimoire isn't open to user. Another request
// can reverse the change while this waits. The lock then answers the change as
// that request left it.
async function lockChange(
  tx: Transaction,
  user: UserId,
  { grimoireId, passageId }: PassageAddress,
  version: number,
): Promise<LockedChange | undefined> {
  const isChange = and(
    eq(passageChanges.passageId, passageId),
    eq(passageChanges.version, version),
  );
  const grimoire = lockedGrimoires(tx, user, [grimoireId]);
  const [row] = await tx
    .with(grimoire)
    .select({
      id: passageChanges.id,
      inverse: passageChanges.inverse,
    })
    .from(grimoire)
    .innerJoin(passages, eq(passages.grimoireId, grimoire.id))
    .innerJoin(passageChanges, eq(passageChanges.passageId, passages.id))
    .where(isChange)
    .for("no key update", { of: [passages, passageChanges] });
  return row;
}

async function undoPassageChange(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { version }: ChangeOf<"undo">,
): Promise<RefusedChange | SavedChange> {
  const change = await lockChange(tx, user, target, version);
  if (change === undefined) {
    return "missing";
  }
  const inverse = PASSAGE_INVERSE.safeParse(change.inverse).data;
  if (inverse === undefined) {
    return "unchanged";
  }
  const saved = await saveTaskChange(tx, user, target, {
    parts: sql`
      ${reversalOf(inverse)},
      used as (
        update passage_changes set inverse = null
        where id = ${change.id} and exists (select from task)
      )
    `,
  });
  if (typeof saved === "string" || inverse.kind !== "check") {
    return saved;
  }
  return { ...saved, healed: inverse.checkOff?.recipients };
}

export { undoPassageChange };
