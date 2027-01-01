import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { checkOff } from "@/server/features/passages/check-off-writes.ts";
import type { SavedChange } from "@/server/features/passages/passage-inverse.ts";
import { undoPassageChange } from "@/server/features/passages/passage-undo.ts";
import { addTask, type QuickAdd } from "@/server/features/passages/task-adds.ts";
import {
  type ChangeOf,
  type DuplicateTask,
  editTask,
  type RefusedChange,
  removeTask,
  splitTask,
} from "@/server/features/passages/task-changes.ts";
import { moveTask, placeTask } from "@/server/features/passages/task-moves.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockTask, type PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";

type Written = RefusedChange | DuplicateTask | SavedChange;

async function changeTask(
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
      return await checkOff(tx, user, locked, change);
    case "edit":
      return await editTask(tx, user, locked, change);
    case "remove":
      return await removeTask(tx, user, locked);
    case "split":
      return await splitTask(tx, user, locked, change);
    default:
      return change satisfies never;
  }
}

/**
 * Makes a one-off task repeatable, or the reverse, and saves the rest of the
 * edit. The move has already checked the new text and label, so a refusal after
 * it is a fault, and the error takes the move back too.
 */
async function turnTask(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { destination, ...edit }: ChangeOf<"edit"> & { readonly destination: PassageId },
): Promise<Written> {
  const { id, text, label } = edit;
  const moved = await moveTask(tx, user, target, { kind: "move", id, destination, text, label });
  if (typeof moved === "string" || "kind" in moved) {
    return moved;
  }
  const edited = await changeTask(tx, user, { ...target, passageId: destination }, edit);
  if (edited === "unchanged") {
    return moved;
  }
  if (typeof edited === "string" || "kind" in edited) {
    throw new Error("The task changed lists, but the rest of its edit was refused");
  }
  return edited;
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
  if (change.kind === "undo") {
    return undoPassageChange(tx, user, target, change);
  }
  if (change.kind === "place") {
    return placeTask(tx, user, target, change);
  }
  if (change.kind === "move") {
    return moveTask(tx, user, target, change);
  }
  if (change.kind === "edit" && change.destination !== undefined) {
    return turnTask(tx, user, target, { ...change, destination: change.destination });
  }
  return changeTask(tx, user, target, change);
}

type PassageWriteResult =
  | { readonly kind: RefusedChange }
  | DuplicateTask
  | {
      readonly kind: "saved";
      readonly version: number;
    };

function resultOf(written: Written): PassageWriteResult {
  if (typeof written === "string") {
    return { kind: written };
  }
  if ("kind" in written) {
    return written;
  }
  return { kind: "saved", version: written.version };
}

function writePassageContents(
  user: UserId,
  goalId: GoalId,
  passageId: PassageId,
  change: TaskChange | QuickAdd,
): Promise<PassageWriteResult> {
  const accounts = [user];
  const goals = [goalId];
  if (change.kind === "move" && change.destinationGoal !== undefined) {
    goals.push(change.destinationGoal);
  }
  return saveChange(
    { name: "writePassageContents", user, changed: { accounts, goals } },
    async (tx) => {
      const written = await changeWithin(tx, user, { goalId, passageId }, change);
      if (typeof written === "object" && "version" in written) {
        accounts.push(...(written.affected ?? []));
      }
      return resultOf(written);
    },
  );
}

export { writePassageContents };
