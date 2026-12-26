import { and, eq, notExists, notInArray, type SQL, sql } from "drizzle-orm";
import {
  isUnavailable,
  type SyncProblem,
} from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { nameConflict } from "@/server/features/passages/passage-names.ts";
import type { ZoteroItem } from "@/server/features/zotero/api/zotero-library.ts";
import {
  SEALED_CONNECTION_FIELDS,
  type SealedConnection,
} from "@/server/features/zotero/zotero-sealed-keys.ts";
import { referenceParts } from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockOwnedZoteroPassage } from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  passageOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// As long as Vercel lets a function run (vercel.json).
const SYNC_HOLD: SQL = sql`interval '1 minute'`;

const HELD_PASSAGE_FIELDS = {
  heldSince: sql<string>`${zoteroPassages.syncStartedAt}::text`,
  zoteroUserId: zoteroPassages.zoteroUserId,
  collectionKey: zoteroPassages.collectionKey,
  itemsVersion: zoteroPassages.itemsVersion,
} as const;

interface HeldPassage extends PassageAddress, Row<typeof HELD_PASSAGE_FIELDS> {
  readonly connection: SealedConnection | undefined;
}

interface FoundCollection {
  readonly collectionName: string;
  readonly items: readonly ZoteroItem[] | undefined;
  readonly itemsVersion: string | null;
  readonly syncedAt: Date;
}

function beginZoteroSync(
  owner: UserId,
  { grimoireId, passageId }: PassageAddress,
): Promise<HeldPassage | "missing" | "already-syncing"> {
  return writeTransaction(
    "beginZoteroSync",
    async (tx) => {
      const its = and(
        eq(zoteroPassages.passageId, passageId),
        eq(zoteroPassages.grimoireId, grimoireId),
        zoteroPassageOwnedBy(owner),
      );
      const [held] = await tx
        .update(zoteroPassages)
        .set({ syncStartedAt: databaseInstant() })
        .where(
          and(
            its,
            sql`(${zoteroPassages.syncStartedAt} is null or ${zoteroPassages.syncStartedAt} < ${databaseInstant()} - ${SYNC_HOLD})`,
          ),
        )
        .returning(HELD_PASSAGE_FIELDS);
      if (held === undefined) {
        const [busy] = await tx
          .select({ passageId: zoteroPassages.passageId })
          .from(zoteroPassages)
          .where(its);
        if (busy === undefined) {
          return "missing";
        }
        return "already-syncing";
      }
      const [connection] = await tx
        .select(SEALED_CONNECTION_FIELDS)
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner));
      return { grimoireId, passageId, ...held, connection };
    },
    owner,
  );
}

async function failZoteroSync(
  owner: UserId,
  { grimoireId, passageId, heldSince }: HeldPassage,
  problem: SyncProblem,
): Promise<void> {
  await writeTransaction(
    "failZoteroSync",
    (tx) =>
      tx
        .update(zoteroPassages)
        .set({
          syncStartedAt: null,
          unavailable: isUnavailable(problem) ? problem : undefined,
          lastSyncProblem: problem,
        })
        .where(
          and(
            eq(zoteroPassages.passageId, passageId),
            sql`${zoteroPassages.syncStartedAt} = ${heldSince}::timestamptz`,
            zoteroPassageOwnedBy(owner),
          ),
        ),
    owner,
  );
  expireReads({ grimoires: [grimoireId] });
}

function savedReferences(
  tx: Transaction,
  owner: UserId,
  { passageId }: HeldPassage,
  items: readonly ZoteroItem[],
): SQL[] {
  const inPassage = and(
    eq(zoteroReferences.passageId, passageId),
    zoteroReferenceOwnedBy(owner),
  );
  const passage = tx
    .select({
      id: sql`${zoteroPassages.passageId}`.as("id"),
      grimoireId: zoteroPassages.grimoireId,
      reordered: zoteroPassages.reordered,
    })
    .from(zoteroPassages)
    .where(
      and(eq(zoteroPassages.passageId, passageId), zoteroPassageOwnedBy(owner)),
    );
  const removed = tx
    .delete(zoteroReferences)
    .where(
      and(
        inPassage,
        notInArray(zoteroReferences.itemKey, sql`(select key from item)`),
      ),
    );
  const { defaultText, worksCited, referenceHref } = essayCitations;
  const found = {
    defaultText: sql`coalesce(item."defaultCitationText", ${defaultText})`,
    worksCited: sql`coalesce(nullif(item.entry, '[]'::jsonb), ${worksCited})`,
    referenceHref: sql`item.href`,
  };
  const cited = tx
    .update(essayCitations)
    .set(found)
    .from(zoteroReferences)
    .innerJoin(sql`item`, sql`item.key = ${zoteroReferences.itemKey}`)
    .where(
      and(
        inPassage,
        eq(essayCitations.referenceId, zoteroReferences.id),
        sql`(${defaultText}, ${worksCited}, ${referenceHref}) is distinct from (${found.defaultText}, ${found.worksCited}, ${found.referenceHref})`,
      ),
    );
  return [
    sql`passage as ${passage}`,
    ...referenceParts(owner, items),
    sql`removed_references as ${removed}`,
    sql`cited as ${cited}`,
  ];
}

function renamed(
  tx: Transaction,
  owner: UserId,
  { grimoireId, passageId }: HeldPassage,
  collectionName: string,
): SQL {
  const name = passageNameOf(collectionName);
  const conflict = nameConflict(tx, grimoireId, name, passageId);
  const update = tx
    .update(passages)
    .set({ name })
    .where(
      and(
        eq(passages.id, passageId),
        passageOwnedBy(owner),
        notExists(conflict),
      ),
    );
  return sql`renamed as ${update}`;
}

async function finishZoteroSync(
  owner: UserId,
  held: HeldPassage,
  { collectionName, items, itemsVersion, syncedAt }: FoundCollection,
): Promise<"synced" | "missing" | "already-syncing"> {
  const outcome = await writeTransaction(
    "finishZoteroSync",
    async (tx) => {
      const locked = await lockOwnedZoteroPassage(tx, owner, held, "update");
      if (locked === undefined) {
        return "missing";
      }
      if (locked.heldSince !== held.heldSince) {
        return "already-syncing";
      }
      const zotero = tx
        .update(zoteroPassages)
        .set({
          syncStartedAt: null,
          collectionName,
          syncedAt,
          unavailable: null,
          lastSyncProblem: null,
          itemsVersion,
        })
        .where(
          and(
            eq(zoteroPassages.passageId, held.passageId),
            zoteroPassageOwnedBy(owner),
          ),
        );
      const parts = [sql`zotero as ${zotero}`];
      if (items !== undefined) {
        parts.push(...savedReferences(tx, owner, held, items));
      }
      if (!locked.customName) {
        parts.push(renamed(tx, owner, held, collectionName));
      }
      await tx.execute(sql`with ${sql.join(parts, sql.raw(", "))} select 1`);
      return "synced";
    },
    owner,
  );
  expireReads({ grimoires: [held.grimoireId] });
  return outcome;
}

export type { FoundCollection };
export { beginZoteroSync, failZoteroSync, finishZoteroSync };
