import { and, eq, lte, or, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroAccess } from "@/server/features/zotero/api/zotero-oauth.ts";
import {
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { isEqualInConstantTime } from "@/server/shared/crypto.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

const AUTHORIZATION_LIFETIME: SQL = sql`interval '1 hour'`;

interface ZoteroAuthorization {
  readonly secret: string;
  readonly returnTo: string;
}

function saveZoteroAuthorization(
  owner: UserId,
  request: {
    readonly token: string;
    readonly secret: string;
    readonly returnTo: string;
  },
): Promise<void> {
  return writeTransaction(
    "saveZoteroAuthorization",
    async (tx) => {
      const secret = await sealZoteroSecret(request.secret, {
        kind: "authorization",
        owner,
        token: request.token,
      });
      await lockAccountForWrite(tx, owner, "no key update");
      const replaced = tx.$with("replaced", {}).as(
        tx
          .delete(zoteroAuthorizations)
          .where(
            or(
              zoteroAuthorizationOwnedBy(owner),
              lte(
                zoteroAuthorizations.createdAt,
                sql`${databaseInstant()} - ${AUTHORIZATION_LIFETIME}`,
              ),
            ),
          )
          .getSQL(),
      );
      await tx
        .with(replaced)
        .insert(zoteroAuthorizations)
        .values({ ...request, secret, userId: owner });
    },
    owner,
  );
}

function takeZoteroAuthorization(
  owner: UserId,
  token: string,
): Promise<ZoteroAuthorization | undefined> {
  return writeTransaction(
    "takeZoteroAuthorization",
    async (tx): Promise<ZoteroAuthorization | undefined> => {
      const [row] = await tx
        .delete(zoteroAuthorizations)
        .where(and(eq(zoteroAuthorizations.token, token), zoteroAuthorizationOwnedBy(owner)))
        .returning({
          secret: zoteroAuthorizations.secret,
          returnTo: zoteroAuthorizations.returnTo,
          fresh: sql<boolean>`${zoteroAuthorizations.createdAt} > ${databaseInstant()} - ${AUTHORIZATION_LIFETIME}`,
        });
      if (row === undefined || !row.fresh) {
        return undefined;
      }
      const secret = await openZoteroSecret(row.secret, {
        kind: "authorization",
        owner,
        token,
      });
      return { secret, returnTo: row.returnTo };
    },
    owner,
  );
}

async function saveZoteroConnection(
  owner: UserId,
  apiKey: string,
  access: ZoteroAccess,
): Promise<string | undefined> {
  const operation = "saveZoteroConnection";
  const earlierKey = await writeTransaction(
    operation,
    async (tx): Promise<string | ZoteroSecretError | undefined> => {
      const connection = {
        apiKey: await sealZoteroSecret(apiKey, { kind: "connection", owner }),
        ...access,
      };
      await lockAccountForWrite(tx, owner, "no key update");
      const [earlier] = await tx
        .select({ apiKey: zoteroConnections.apiKey })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner))
        .for("update");
      await tx
        .insert(zoteroConnections)
        .values({ ...connection, userId: owner })
        .onConflictDoUpdate({
          target: zoteroConnections.userId,
          set: { ...connection, connectedAt: databaseInstant() },
        });
      if (earlier === undefined) {
        return undefined;
      }
      let previousApiKey: string;
      try {
        previousApiKey = await openZoteroSecret(earlier.apiKey, {
          kind: "connection",
          owner,
        });
      } catch (error) {
        if (error instanceof ZoteroSecretError) {
          return error;
        }
        throw error;
      }
      if (isEqualInConstantTime(previousApiKey, apiKey)) {
        return undefined;
      }
      return previousApiKey;
    },
    owner,
  );
  expireReads({ accounts: [owner] });
  if (earlierKey instanceof ZoteroSecretError) {
    logFailure("zotero-error", "key-not-revoked", { operation, account: owner }, earlierKey);
    return undefined;
  }
  return earlierKey;
}

interface EndedConnection {
  readonly sealedKey: string;
  readonly grimoires: readonly GrimoireId[];
}

async function endConnection(
  tx: Transaction,
  owner: UserId,
  sealedKey?: string,
): Promise<EndedConnection | undefined> {
  const hasKey: SQL | undefined =
    sealedKey === undefined ? undefined : eq(zoteroConnections.apiKey, sealedKey);
  const ended = tx
    .delete(zoteroConnections)
    .where(and(zoteroConnectionOwnedBy(owner), hasKey))
    .returning({
      zoteroUserId: zoteroConnections.zoteroUserId,
      apiKey: zoteroConnections.apiKey,
    });
  const closed = tx
    .update(zoteroPassages)
    .set({ unavailable: "access-ended" })
    .where(
      and(
        zoteroPassageOwnedBy(owner),
        eq(zoteroPassages.zoteroUserId, sql`(select zotero_user_id from ended)`),
      ),
    )
    .returning({ grimoireId: zoteroPassages.grimoireId });
  const { rows } = await tx.execute<{
    sealedKey: string;
    grimoires: readonly GrimoireId[];
  }>(sql`
    with ended as ${ended}, closed as ${closed}
    select api_key as "sealedKey",
      array(select distinct grimoire_id::text from closed) as grimoires
    from ended
  `);
  return rows[0];
}

function endZoteroConnection(owner: UserId, sealedKey: string): Promise<WriteResult> {
  const grimoires: GrimoireId[] = [];
  return saveChange(
    { name: "endZoteroConnection", user: owner, changed: { accounts: [owner], grimoires } },
    async (tx): Promise<WriteResult> => {
      const ended = await endConnection(tx, owner, sealedKey);
      if (ended === undefined) {
        return { kind: "missing" };
      }
      grimoires.push(...ended.grimoires);
      return { kind: "saved" };
    },
  );
}

async function takeZoteroConnection(owner: UserId): Promise<string | undefined> {
  let apiKey: string | undefined;
  const ended = await writeTransaction(
    "takeZoteroConnection",
    async (tx) => {
      const connection = await endConnection(tx, owner);
      if (connection !== undefined) {
        apiKey = await openZoteroSecret(connection.sealedKey, {
          kind: "connection",
          owner,
        });
      }
      return connection;
    },
    owner,
  );
  if (ended !== undefined) {
    expireReads({ accounts: [owner], grimoires: ended.grimoires });
  }
  return apiKey;
}

export {
  endZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
  takeZoteroConnection,
};
