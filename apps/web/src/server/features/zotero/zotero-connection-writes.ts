// Users' Zotero connections and the OAuth requests that become them, in
// Postgres. Each belongs to its user alone
// (src/server/shared/db/owner-scope.ts). The API key stays inside
// src/server/features/zotero/: what pages read is a ZoteroConnection, which
// holds no key.

import { and, eq, lte, or, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroAccess } from "@/server/features/zotero/api/zotero-oauth.ts";
import {
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { isEqualInConstantTime } from "@/server/shared/crypto/hmac.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { saveTogether } from "@/server/shared/db/one-statement.ts";
import {
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

// How long a user has to approve access on Zotero's site.
const AUTHORIZATION_LIFETIME: SQL = sql`interval '1 hour'`;

// What finishing an approved OAuth request needs.
interface ZoteroAuthorization {
  readonly secret: string;
  readonly returnTo: string;
}

// Keeps an OAuth request while the user approves it on Zotero's site, in
// place of any earlier one of theirs, and prunes expired requests.
function saveZoteroAuthorization(
  owner: UserId,
  request: {
    readonly token: string;
    readonly secret: string;
    readonly returnTo: string;
  },
): Promise<void> {
  return writeTransaction("saveZoteroAuthorization", async (tx) => {
    const secret = await sealZoteroSecret(request.secret, {
      kind: "authorization",
      owner,
      token: request.token,
    });
    // The account's own row makes two replacements wait for each other even
    // before a Zotero row exists.
    await lockAccountForWrite(tx, owner, "no key update");
    const replaced = tx
      .delete(zoteroAuthorizations)
      .where(
        or(
          zoteroAuthorizationOwnedBy(owner),
          lte(
            zoteroAuthorizations.createdAt,
            sql`${databaseInstant()} - ${AUTHORIZATION_LIFETIME}`,
          ),
        ),
      );
    const added = tx
      .insert(zoteroAuthorizations)
      .values({ ...request, secret, userId: owner });
    await saveTogether(tx, [replaced, added]);
  });
}

// The user's OAuth request for the token, which this ends, or undefined
// when they have none for it or it has expired.
function takeZoteroAuthorization(
  owner: UserId,
  token: string,
  now?: Date,
): Promise<ZoteroAuthorization | undefined> {
  return writeTransaction(
    "takeZoteroAuthorization",
    async (tx): Promise<ZoteroAuthorization | undefined> => {
      const [row] = await tx
        .delete(zoteroAuthorizations)
        .where(
          and(
            eq(zoteroAuthorizations.token, token),
            zoteroAuthorizationOwnedBy(owner),
          ),
        )
        .returning({
          secret: zoteroAuthorizations.secret,
          returnTo: zoteroAuthorizations.returnTo,
          fresh: sql<boolean>`${zoteroAuthorizations.createdAt} > ${databaseInstant(now)} - ${AUTHORIZATION_LIFETIME}`,
        });
      if (row === undefined || !row.fresh) {
        return undefined;
      }
      // If the deployment cannot open the secret, keep the request retryable.
      const secret = await openZoteroSecret(row.secret, {
        kind: "authorization",
        owner,
        token,
      });
      return { secret, returnTo: row.returnTo };
    },
  );
}

// Puts the sealed key and its account in place of the user's connection, and
// answers the sealed key that was there, or null. Undefined when another
// connection was added after this statement began: its key isn't known yet,
// so the statement leaves it, and tx holds it for the next try.
async function replaceConnection(
  tx: Transaction,
  owner: UserId,
  connection: {
    readonly apiKey: string;
    readonly zoteroUserId: string;
    readonly username: string;
  },
): Promise<string | null | undefined> {
  const earlier = tx
    .$with("earlier")
    .as(
      tx
        .select({ apiKey: zoteroConnections.apiKey })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner))
        .for("update"),
    );
  const earlierKey = sql<string | null>`(select api_key from earlier)`;
  const [saved] = await tx
    .with(earlier)
    .insert(zoteroConnections)
    .values({ ...connection, userId: owner })
    .onConflictDoUpdate({
      target: zoteroConnections.userId,
      set: { ...connection, connectedAt: databaseInstant() },
      setWhere: eq(zoteroConnections.apiKey, earlierKey),
    })
    .returning({ earlierKey });
  return saved?.earlierKey;
}

// Saves the user's connection with its key, in place of any earlier one,
// and answers the earlier key, which no longer serves. Undefined when there
// was none, it is the same key, or this deployment can't open it, as after
// SESSION_SECRET changed. Connecting again is the way out of that, so the new
// connection is saved, and the log says that the earlier key was not revoked.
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
      let earlier = await replaceConnection(tx, owner, connection);
      if (earlier === undefined) {
        earlier = await replaceConnection(tx, owner, connection);
      }
      if (earlier === undefined) {
        throw new Error("Saving a Zotero connection saved nothing");
      }
      if (earlier === null) {
        return undefined;
      }
      let previousApiKey: string;
      try {
        previousApiKey = await openZoteroSecret(earlier, {
          kind: "connection",
          owner,
        });
      } catch (error) {
        if (error instanceof ZoteroSecretError) {
          return error;
        }
        throw error;
      }
      if (await isEqualInConstantTime(previousApiKey, apiKey)) {
        return undefined;
      }
      return previousApiKey;
    },
  );
  expireReads({ accounts: [owner] });
  if (earlierKey instanceof ZoteroSecretError) {
    logFailure("zotero-error", "key-not-revoked", operation, earlierKey);
    return undefined;
  }
  return earlierKey;
}

interface EndedConnection {
  readonly sealedKey: string;
  readonly grimoires: readonly GrimoireId[];
}

// Ends the user's connection, or only the one with the sealed key when one is
// given, and marks the collections of the passages in grimoires they own
// unavailable until a sync reaches them again. Undefined when there was no such
// connection.
async function endConnection(
  tx: Transaction,
  owner: UserId,
  sealedKey?: string,
): Promise<EndedConnection | undefined> {
  const hasKey: SQL | undefined =
    sealedKey === undefined
      ? undefined
      : eq(zoteroConnections.apiKey, sealedKey);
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
        eq(
          zoteroPassages.zoteroUserId,
          sql`(select zotero_user_id from ended)`,
        ),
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

// Ends the user's connection once Zotero refused its key, unless they
// connected again since. "missing" when they have no connection with the
// key, given as it is stored (zotero-sealed-keys.ts).
async function endZoteroConnection(
  owner: UserId,
  sealedKey: string,
): Promise<"ended" | "missing"> {
  const ended = await writeTransaction("endZoteroConnection", (tx) =>
    endConnection(tx, owner, sealedKey),
  );
  if (ended === undefined) {
    return "missing";
  }
  expireReads({ accounts: [owner], grimoires: ended.grimoires });
  return "ended";
}

// Ends the user's connection and answers its key, for Zotero to revoke.
// Undefined when they have none.
async function takeZoteroConnection(
  owner: UserId,
): Promise<string | undefined> {
  let apiKey: string | undefined;
  const ended = await writeTransaction("takeZoteroConnection", async (tx) => {
    const connection = await endConnection(tx, owner);
    if (connection !== undefined) {
      // If the deployment cannot open the key, the connection stays, so the
      // key isn't lost before it is revoked.
      apiKey = await openZoteroSecret(connection.sealedKey, {
        kind: "connection",
        owner,
      });
    }
    return connection;
  });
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
