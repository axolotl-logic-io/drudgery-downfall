// Undo and Redo of a passage's changes. Each reverses a change from the inverse
// it left (src/server/features/passages/passage-inverse.ts), and leaves one in
// turn. It takes two statements: the locks, and then the reversal, which checks
// what it reverses.
import { and, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type Inverse,
  isSameCadence,
  PASSAGE_INVERSE,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import { restoredCheckOff } from "@/server/features/passages/reverse-check-off.ts";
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
import { passageChangeOpenTo } from "@/server/shared/db/owner-scope.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface LockedChange {
  readonly id: string;
  readonly inverse: unknown;
  readonly isLatest: boolean;
  // The grimoire's.
  readonly status: GrimoireStatus;
}

// The accounts that reversing the change can give a check-off or its healing
// back to, as a subquery.
function checkOffAccounts(tx: Transaction, change: SQL | undefined): SQL {
  const checkOff = sql`${passageChanges.inverse} -> 'checkOff'`;
  const people = tx
    .select({
      id: sql`jsonb_array_elements_text(
        coalesce(${checkOff} -> 'recipients', '[]')
          || jsonb_build_array(${checkOff} -> 'userId')
      )::uuid`,
    })
    .from(passageChanges)
    .where(change);
  return sql`${people}`;
}

// Locks the acting account and those that the change's check-off names, the
// grimoire, the passage and the change. Undefined when the change is gone or
// its grimoire isn't open to user. Another request can reverse the change while
// this waits. The lock then answers the change as that request left it.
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
  const people = checkOffAccounts(tx, and(isChange, passageChangeOpenTo(user)));
  const grimoire = lockedGrimoires(tx, user, [grimoireId], {
    accounts: or(eq(users.id, user), inArray(users.id, people)),
  });
  const [row] = await tx
    .with(grimoire)
    .select({
      id: passageChanges.id,
      inverse: passageChanges.inverse,
      isLatest: sql<boolean>`${passages.version} = ${passageChanges.version}`,
      status: grimoire.status,
    })
    .from(grimoire)
    .innerJoin(passages, eq(passages.grimoireId, grimoire.id))
    .innerJoin(passageChanges, eq(passageChanges.passageId, passages.id))
    .where(isChange)
    .for("no key update", { of: [passages, passageChanges] });
  return row;
}

function isRecurrenceStarting({ kind, before, after }: Inverse): boolean {
  if (kind === "add") {
    return before?.recurring === true;
  }
  return (
    kind === "edit" &&
    before !== undefined &&
    after !== undefined &&
    !isSameCadence(before, after)
  );
}

async function reversePassageChange(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { kind, version }: ChangeOf<"undo" | "redo">,
): Promise<RefusedChange | SavedChange> {
  const isRedo = kind === "redo";
  const change = await lockChange(tx, user, target, version);
  if (change === undefined) {
    return "missing";
  }
  const inverse = PASSAGE_INVERSE.safeParse(change.inverse).data;
  const isRedoInverse = inverse?.redo === true;
  if (inverse === undefined || isRedoInverse !== isRedo) {
    return "unchanged";
  }
  // A task repeats again only in an Active grimoire.
  if (isRedo && isRecurrenceStarting(inverse) && change.status !== "active") {
    return "missing";
  }
  const reversal = reversalOf(inverse);
  // Redo only while this is the passage's latest change.
  if (reversal === undefined || (isRedo && !change.isLatest)) {
    return "unchanged";
  }
  const saved = await saveTaskChange(tx, user, target, {
    inverse: reversal.inverse,
    parts: sql`
      ${reversal.parts},
      used as (
        update passage_changes set inverse = null
        where id = ${change.id} and exists (select from task)
      )
    `,
  });
  if (typeof saved === "string") {
    return saved;
  }
  return { ...saved, healed: restoredCheckOff(inverse)?.recipients };
}

export { reversePassageChange };
