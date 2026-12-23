// The one write of a list's items. The file for each kind of change makes it.
// Each change starts with the one statement that locks what it needs
// (src/server/shared/db/grimoire-write-lock.ts), and then the reads it
// changed expire.

import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { checkOff } from "@/server/features/passages/check-off-writes.ts";
import type { SavedChange } from "@/server/features/passages/passage-inverse.ts";
import { reversePassageChange } from "@/server/features/passages/passage-undo.ts";
import {
  addTask,
  type QuickAdd,
} from "@/server/features/passages/task-adds.ts";
import {
  type ChangeOf,
  editTask,
  type RefusedChange,
  removeTask,
  splitTask,
} from "@/server/features/passages/task-changes.ts";
import { moveItem, placeItem } from "@/server/features/passages/task-moves.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockTask,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type Written = RefusedChange | SavedChange;

// Changes one item where it is.
async function changeItem(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"check" | "edit" | "remove" | "split">,
): Promise<Written> {
  const locked = await lockTask(tx, user, { ...target, id: change.id });
  if (locked === undefined) {
    return "missing";
  }
  switch (change.kind) {
    case "check":
      return await checkOff(tx, user, locked.task, change.checkedOff);
    case "edit":
      return await editTask(tx, user, locked, change);
    case "remove":
      return await removeTask(tx, user, locked);
    default:
      return await splitTask(tx, user, locked, change);
  }
}

function changeWithin(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: TaskChange | QuickAdd,
): Promise<Written> {
  if (change.kind === "add" || change.kind === "quick-add") {
    return addTask(tx, user, target, change);
  }
  if (change.kind === "undo" || change.kind === "redo") {
    return reversePassageChange(tx, user, target, change);
  }
  if (change.kind === "place") {
    return placeItem(tx, user, target, change);
  }
  if (change.kind === "move") {
    return moveItem(tx, user, target, change);
  }
  return changeItem(tx, user, target, change);
}

type PassageWriteResult =
  | { readonly result: RefusedChange }
  | {
      readonly result: "saved";
      readonly version: number;
    };

async function writePassageContents(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
  change: TaskChange | QuickAdd,
): Promise<PassageWriteResult> {
  const written = await writeTransaction("writePassageContents", (tx) =>
    changeWithin(tx, user, { questId, listId }, change),
  );
  if (written === "invalid-text") {
    return { result: written };
  }
  const accounts = [user];
  const changed = [questId];
  if (typeof written === "object") {
    accounts.push(...(written.healed ?? []));
  }
  if (change.kind === "move" && change.destinationGrimoire !== undefined) {
    changed.push(change.destinationGrimoire);
  }
  // A "missing" or "unchanged" result can mean the page is out of date, so
  // its reads expire to show what is there now.
  expireReads({ accounts, quests: changed });
  if (typeof written === "string") {
    return { result: written };
  }
  return { result: "saved", version: written.version };
}

export { writePassageContents };
