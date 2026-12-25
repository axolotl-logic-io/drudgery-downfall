// Undo of a passage's changes. It reverses a change from the inverse it left
// (src/server/features/passages/passage-inverse.ts), and can't itself be
// undone. It takes two statements: the locks, and then the reversal, which
// checks what it reverses. Fights that have ended are saved between them.
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { UserId } from "@/domain/shared/ids.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import {
  type Inverse,
  PASSAGE_INVERSE,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import {
  hasRestoredText,
  reversalOf,
} from "@/server/features/passages/reverse-task.ts";
import {
  type ChangeOf,
  type DuplicateTask,
  findDuplicate,
  type RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockedGrimoires,
  type PassageAddress,
  peopleOf,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

// Kinds that have no Undo now. Changes from before still have one stored.
const RETIRED_INVERSE = z.object({
  kind: z.enum(["recurring", "move", "place"]),
});

interface LockedChange {
  readonly id: string;
  readonly inverse: unknown;
  // The people of the grimoire, and those whose check-off the change gave or
  // took back, or whom it healed, who have fights to save first.
  readonly fighters: readonly UserId[];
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
      fighters: unsavedFighters(sql`
        ${peopleOf([grimoireId])}
        union all
        select (person #>> '{}')::uuid from (
          select jsonb_path_query(${passageChanges.inverse}, '$.*.userId')
          union all
          select jsonb_path_query(${passageChanges.inverse}, '$.*.recipients[*]')
        ) as check_off (person)
      `),
    })
    .from(grimoire)
    .innerJoin(passages, eq(passages.grimoireId, grimoire.id))
    .innerJoin(passageChanges, eq(passageChanges.passageId, passages.id))
    .where(isChange)
    .for("no key update", { of: [passages, passageChanges] });
  return row;
}

// The stored inverse, or undefined when an Undo has used it or when it can't be
// read. The log leaves out its values, which hold the task's text.
function readInverse(stored: unknown): Inverse | undefined {
  if (stored === null || RETIRED_INVERSE.safeParse(stored).success) {
    return undefined;
  }
  const { data, error } = PASSAGE_INVERSE.safeParse(stored);
  if (error !== undefined) {
    const issues = error.issues.map(
      ({ path, code }) => `${path.join(".")}: ${code}`,
    );
    logFailure(
      "app-error",
      "unreadable-inverse",
      "undoPassageChange",
      new Error(issues.join(", ")),
    );
  }
  return data;
}

async function undoPassageChange(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { version }: ChangeOf<"undo">,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const change = await lockChange(tx, user, target, version);
  if (change === undefined) {
    return "missing";
  }
  const inverse = readInverse(change.inverse);
  if (inverse === undefined) {
    return "unchanged";
  }
  await saveEndedFights(tx, change.fighters);
  const saved = await saveTaskChange(tx, user, target, {
    parts: sql`
      ${reversalOf(inverse)},
      used as (
        update passage_changes set inverse = null
        where id = ${change.id} and exists (select from task)
      )
    `,
  });
  if (saved === "unchanged") {
    return (await findDuplicate(tx, user, hasRestoredText(inverse))) ?? saved;
  }
  if (typeof saved === "string" || inverse.kind !== "check") {
    return saved;
  }
  return { ...saved, healed: inverse.checkOff?.recipients };
}

export { undoPassageChange };
