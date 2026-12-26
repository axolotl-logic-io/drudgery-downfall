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
import {
  expireAfterWrite,
  expireReads,
} from "@/server/shared/db/read-cache.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const UUID_HASH =
  /^(?<first>[\da-f]{8})(?<second>[\da-f]{4}).(?<version>[\da-f]{3}).(?<variant>[\da-f]{3})(?<last>[\da-f]{12}).*$/u;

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

async function startGrimoire(
  owner: UserId,
  name: GrimoireName,
  {
    submissionId,
    motivation,
  }: { readonly submissionId: string; readonly motivation?: string },
): Promise<GrimoireId> {
  const id = submittedGrimoireId(owner, submissionId);
  await withAppErrors(
    "startGrimoire",
    () =>
      getDb()
        .insert(grimoires)
        .values({ id, motivation, userId: owner, name })
        .onConflictDoNothing({ target: grimoires.id }),
    owner,
  );
  expireReads({ accounts: [owner] });
  return id;
}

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
    user,
  );
  if (outcome === "saved") {
    expireReads({ accounts: [user], grimoires: [id] });
  }
  return outcome;
}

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
    user,
  );
  expireAfterWrite(user, outcome === "saved", {
    accounts: [user],
    grimoires: [id],
  });
  return outcome;
}

export { changeGrimoireStatus, renameGrimoire, startGrimoire };
