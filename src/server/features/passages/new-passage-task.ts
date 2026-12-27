import type {
  Passage,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { NewPassageQuickAdd } from "@/domain/features/quick-add/quick-add.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { addPassage } from "@/server/features/passages/passage-writes.ts";
import { addTask } from "@/server/features/passages/task-adds.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type NewPassageTask =
  | {
      readonly kind: "saved";
      readonly passage: Passage;
      readonly version: number;
    }
  | PassageNameConflict
  | { readonly kind: "missing" };

// One transaction saves both, so a failure never leaves an empty passage.
async function addTaskToNewPassage(
  user: UserId,
  { grimoireId, newPassage, ...task }: NewPassageQuickAdd,
): Promise<NewPassageTask> {
  const accounts = [user];
  const written = await writeTransaction(
    "addTaskToNewPassage",
    async (tx): Promise<NewPassageTask> => {
      const locked = await lockGrimoires(tx, user, [grimoireId], {
        active: [grimoireId],
      });
      if (locked === "missing") {
        return { kind: "missing" };
      }
      const made = await addPassage(
        tx,
        { user, grimoireId, destination: grimoireId },
        { name: newPassage, type: "task" },
      );
      if (made.kind === "name-taken") {
        return made;
      }
      if (made.kind !== "saved") {
        return { kind: "missing" };
      }
      const { passage } = made;
      const added = await addTask(
        tx,
        user,
        { grimoireId, passageId: passage.id },
        { kind: "quick-add", ...task },
      );
      if (typeof added === "string" || "kind" in added) {
        throw new Error("A new passage refused its first task");
      }
      accounts.push(...(added.healed ?? []));
      return { kind: "saved", passage, version: added.version };
    },
    user,
  );
  if (written.kind === "saved") {
    expireReads({ accounts, grimoires: [grimoireId] });
  }
  return written;
}

export { addTaskToNewPassage };
