import { and, eq, type SQLWrapper, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { AccountLock } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  grimoireOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";

type GrimoireLock = Exclude<AccountLock, "key share">;

const LOCKED_PASSAGE_FIELDS = {
  collectionName: zoteroPassages.collectionName,
  customName: zoteroPassages.customName,
  heldSince: sql<string | null>`${zoteroPassages.syncStartedAt}::text`,
} as const;
type LockedPassage = Row<typeof LOCKED_PASSAGE_FIELDS>;

function lockingOwnedGrimoire(
  tx: Transaction,
  owner: UserId,
  grimoireId: GrimoireId,
  strength: GrimoireLock,
): SQLWrapper & PromiseLike<{ readonly id: string }[]> {
  return tx
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(and(eq(grimoires.id, grimoireId), grimoireOwnedBy(owner)))
    .for(strength);
}

async function lockOwnedGrimoire(
  tx: Transaction,
  owner: UserId,
  grimoireId: GrimoireId,
  strength: GrimoireLock,
): Promise<"locked" | "missing"> {
  const [grimoire] = await lockingOwnedGrimoire(
    tx,
    owner,
    grimoireId,
    strength,
  );
  if (grimoire === undefined) {
    return "missing";
  }
  return "locked";
}

async function lockOwnedZoteroPassage(
  tx: Transaction,
  owner: UserId,
  { grimoireId, passageId }: PassageAddress,
  strength: GrimoireLock,
): Promise<LockedPassage | undefined> {
  const grimoire = lockingOwnedGrimoire(tx, owner, grimoireId, strength);
  const [passage] = await tx
    .select(LOCKED_PASSAGE_FIELDS)
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.passageId, passageId),
        sql`${zoteroPassages.grimoireId} = any(array${grimoire})`,
        zoteroPassageOwnedBy(owner),
      ),
    )
    .for("no key update");
  return passage;
}

export { lockOwnedGrimoire, lockOwnedZoteroPassage };
