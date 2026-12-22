// Users' Zotero connections and the OAuth requests that become them, in
// Postgres. Each belongs to its user alone
// (src/server/db/shared/owner-scope.ts). The API key stays in this module,
// zotero-key-reads.ts and src/server/zotero/: what pages read is a
// ZoteroConnection, which holds no key.

import { and, eq, lte, or, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import { lockAccountForWrite } from "@/server/db/shared/account-write-lock.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/db/tables/zotero.ts";
import { isEqualInConstantTime } from "@/server/infrastructure/crypto/hmac.ts";
import type { ZoteroAccess } from "@/server/infrastructure/zotero/zotero-oauth.ts";
import {
  openZoteroSecret,
  sealZoteroSecret,
} from "@/server/infrastructure/zotero/zotero-secret.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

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
    await tx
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
    await tx
      .insert(zoteroAuthorizations)
      .values({ ...request, secret, userId: owner });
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

// Saves the user's connection with its key, in place of any earlier one,
// and answers the earlier key, which no longer serves. Undefined when there
// was none, or it is the same key.
async function saveZoteroConnection(
  owner: UserId,
  apiKey: string,
  access: ZoteroAccess,
): Promise<string | undefined> {
  const earlierKey = await writeTransaction(
    "saveZoteroConnection",
    async (tx): Promise<string | undefined> => {
      const sealedApiKey = await sealZoteroSecret(apiKey, {
        kind: "connection",
        owner,
      });
      await lockAccountForWrite(tx, owner, "no key update");
      const [earlier] = await tx
        .select({ apiKey: zoteroConnections.apiKey })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner))
        .for("update");
      let previousApiKey: string | undefined;
      if (earlier !== undefined) {
        previousApiKey = await openZoteroSecret(earlier.apiKey, {
          kind: "connection",
          owner,
        });
      }
      const connection = {
        apiKey: sealedApiKey,
        zoteroUserId: access.zoteroUserId,
        username: access.username,
        writeAccess: access.write,
      };
      await tx
        .insert(zoteroConnections)
        .values({ ...connection, userId: owner })
        .onConflictDoUpdate({
          target: zoteroConnections.userId,
          set: { ...connection, connectedAt: databaseInstant() },
        });
      if (
        previousApiKey === undefined ||
        (await isEqualInConstantTime(previousApiKey, apiKey))
      ) {
        return undefined;
      }
      return previousApiKey;
    },
  );
  expireReads({ accounts: [owner] });
  return earlierKey;
}

// Ends the user's connection, if it still has the key, and marks the
// collections of the lists in quests they own unavailable until a sync
// reaches them again. "missing" when they have no connection with the key.
async function endZoteroConnection(
  owner: UserId,
  apiKey: string,
): Promise<"ended" | "missing"> {
  const changed = await writeTransaction(
    "endZoteroConnection",
    async (tx): Promise<{ readonly questId: string }[] | undefined> => {
      const [stored] = await tx
        .select({
          zoteroUserId: zoteroConnections.zoteroUserId,
          apiKey: zoteroConnections.apiKey,
        })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner))
        .for("update");
      if (stored === undefined) {
        return undefined;
      }
      const storedApiKey = await openZoteroSecret(stored.apiKey, {
        kind: "connection",
        owner,
      });
      if (!(await isEqualInConstantTime(storedApiKey, apiKey))) {
        return undefined;
      }
      await tx.delete(zoteroConnections).where(zoteroConnectionOwnedBy(owner));
      return tx
        .update(zoteroPassages)
        .set({ unavailable: "access-ended" })
        .where(
          and(
            zoteroPassageOwnedBy(owner),
            eq(zoteroPassages.zoteroUserId, stored.zoteroUserId),
          ),
        )
        .returning({ questId: zoteroPassages.questId });
    },
  );
  if (changed === undefined) {
    return "missing";
  }
  expireReads({
    accounts: [owner],
    quests: changed.flatMap(({ questId }) => parseGrimoireId(questId) ?? []),
  });
  return "ended";
}

export {
  endZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
};
