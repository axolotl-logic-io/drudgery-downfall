// Grimoires, stored in Postgres. A grimoire is open to its owner and its
// accepted members (src/server/shared/db/owner-scope.ts): every function takes
// the acting user first and changes only grimoires open to them. An id from
// outside the code, such as a route parameter, is looked up as a string;
// anything malformed, unknown or another user's is not found.

import { and, eq } from "drizzle-orm";
import type { GrimoireName } from "@/domain/features/grimoires/grimoire-name.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const UUID_HASH =
  /^(?<first>[\da-f]{8})(?<second>[\da-f]{4}).(?<version>[\da-f]{3}).(?<variant>[\da-f]{3})(?<last>[\da-f]{12}).*$/u;

// Assign the same UUIDv8 to every retry of this owner's submission so the
// primary key prevents a retry from creating another grimoire.
function submittedGrimoireId(owner: UserId, submissionId: string): GrimoireId {
  const hex = hexSha256(
    `start-grimoire:${owner}:${submissionId.toLowerCase()}`,
  );
  return GRIMOIRE_ID.parse(
    hex.replace(
      UUID_HASH,
      "$<first>-$<second>-8$<version>-8$<variant>-$<last>",
    ),
  );
}

// Starts an empty grimoire, once per submission, and answers its id. A repeated
// submission leaves the grimoire that it already started alone.
async function startGrimoire(
  owner: UserId,
  name: GrimoireName,
  {
    submissionId,
    startingContext,
  }: { readonly submissionId: string; readonly startingContext?: string },
): Promise<GrimoireId> {
  const id = submittedGrimoireId(owner, submissionId);
  await withAppErrors("startGrimoire", () =>
    getDb()
      .insert(grimoires)
      .values({ id, startingContext, userId: owner, name })
      .onConflictDoNothing({ target: grimoires.id }),
  );
  // Also for a repeated submission: the first can save the grimoire and then
  // fail before it gets here.
  expireReads({ accounts: [owner] });
  return id;
}

// Updates a grimoire that tx has locked. It checks membership again, because a
// removal can have held the lock before.
async function updateLockedGrimoire(
  tx: Transaction,
  user: UserId,
  id: GrimoireId,
  change: { readonly name: GrimoireName } | { readonly status: GrimoireStatus },
): Promise<"saved" | "missing"> {
  const updated = await tx
    .update(grimoires)
    .set(change)
    .where(and(eq(grimoires.id, id), grimoireOpenTo(user)))
    .returning({ id: grimoires.id });
  if (updated.length === 0) {
    return "missing";
  }
  return "saved";
}

// The owner or a member can rename a grimoire. An unknown or inaccessible id is
// "missing" and changes nothing.
async function renameGrimoire(
  user: UserId,
  id: GrimoireId,
  name: GrimoireName,
): Promise<"saved" | "missing"> {
  const outcome = await writeTransaction(
    "renameGrimoire",
    async (tx): Promise<"saved" | "missing"> => {
      if ((await lockGrimoires(tx, user, [id])) === "missing") {
        return "missing";
      }
      return await updateLockedGrimoire(tx, user, id, { name });
    },
  );
  // When it is missing, the user's reads stay, because the settings dialog is
  // open with the name they wrote, and a refresh would take it away with the
  // page.
  if (outcome === "saved") {
    expireReads({ accounts: [user], grimoires: [id] });
  }
  return outcome;
}

// Deletes or restores an open grimoire, keeping its contents and membership.
async function changeGrimoireStatus(
  user: UserId,
  id: GrimoireId,
  status: GrimoireStatus,
): Promise<"saved" | "missing"> {
  const outcome = await writeTransaction(
    "changeGrimoireStatus",
    async (tx): Promise<"saved" | "missing"> => {
      const fighters = await lockGrimoires(tx, user, [id]);
      if (fighters === "missing") {
        return "missing";
      }
      await saveEndedFights(tx, fighters);
      return await updateLockedGrimoire(tx, user, id, { status });
    },
  );
  if (outcome === "saved") {
    expireReads({ accounts: [user], grimoires: [id] });
  } else {
    // The grimoire is no longer open to the user, so their page is out of date.
    expireReads({ accounts: [user] });
  }
  return outcome;
}

export { changeGrimoireStatus, renameGrimoire, startGrimoire };
