// Quests, stored in Postgres. A quest is open to its owner and its accepted
// members (src/server/shared/db/owner-scope.ts): every function takes the
// acting user first and changes only quests open to them. An id from outside
// the code, such as a route parameter, is looked up as a string; anything
// malformed, unknown or another user's is not found.

import { and, eq } from "drizzle-orm";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireName } from "@/domain/features/grimoires/grimoire-name.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import {
  GRIMOIRE_COLUMNS,
  toGrimoires,
} from "@/server/features/grimoires/grimoire-reads.ts";
import { hexSha256 } from "@/server/shared/crypto/hexadecimal.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const UUID_HASH =
  /^(?<first>[\da-f]{8})(?<second>[\da-f]{4}).(?<version>[\da-f]{3}).(?<variant>[\da-f]{3})(?<last>[\da-f]{12}).*$/u;

// Assign the same UUIDv8 to every retry of this owner's submission so
// the primary key prevents a retry from creating another quest.
async function submittedGrimoireId(
  owner: UserId,
  submissionId: string,
): Promise<GrimoireId> {
  const hex = await hexSha256(
    `start-quest:${owner}:${submissionId.toLowerCase()}`,
  );
  return GRIMOIRE_ID.parse(
    hex.replace(
      UUID_HASH,
      "$<first>-$<second>-8$<version>-8$<variant>-$<last>",
    ),
  );
}

// Starts an empty quest, once per submission. A quest that already has the
// submission's id is left alone, and none is made.
async function startGrimoire(
  owner: UserId,
  name: GrimoireName,
  {
    submissionId,
    startingContext,
  }: { readonly submissionId: string; readonly startingContext?: string },
): Promise<Grimoire | undefined> {
  const id = await submittedGrimoireId(owner, submissionId);
  const inserted = await withAppErrors("startGrimoire", () =>
    getDb()
      .insert(quests)
      .values({ id, startingContext, userId: owner, name })
      .onConflictDoNothing({ target: quests.id })
      .returning(GRIMOIRE_COLUMNS),
  );
  // A new quest is its owner's own, with no members yet.
  const [created] = toGrimoires(
    owner,
    inserted.map((row) => ({
      ...row,
      ownerId: owner,
      ownerName: null,
      hasMembers: false,
    })),
  );
  if (created !== undefined) {
    expireReads({ accounts: [owner] });
  }
  return created;
}

// The owner or a member can rename a quest. An unknown or inaccessible id
// is "missing" and changes nothing.
async function renameGrimoire(
  owner: UserId,
  id: GrimoireId,
  name: GrimoireName,
): Promise<"saved" | "missing"> {
  const renamed = await withAppErrors("renameGrimoire", () =>
    getDb()
      .update(quests)
      .set({ name })
      .where(and(eq(quests.id, id), grimoireOpenTo(owner)))
      .returning({ id: quests.id }),
  );
  if (renamed.length === 0) {
    return "missing";
  }
  expireReads({ accounts: [owner], quests: [id] });
  return "saved";
}

// Deletes or restores an open quest, keeping its contents and membership.
async function changeGrimoireStatus(
  user: UserId,
  id: GrimoireId,
  status: GrimoireStatus,
): Promise<"saved" | "missing"> {
  const outcome = await writeTransaction(
    "changeGrimoireStatus",
    async (tx): Promise<"saved" | "missing"> => {
      if ((await lockGrimoires(tx, user, [id])) === "missing") {
        return "missing";
      }
      // Recheck membership after obtaining the lock used by member removal.
      const updated = await tx
        .update(quests)
        .set({ status })
        .where(and(eq(quests.id, id), grimoireOpenTo(user)))
        .returning({ id: quests.id });
      if (updated.length === 0) {
        return "missing";
      }
      return "saved";
    },
  );
  if (outcome === "saved") {
    expireReads({ accounts: [user], quests: [id] });
  }
  return outcome;
}

export { changeGrimoireStatus, renameGrimoire, startGrimoire };
