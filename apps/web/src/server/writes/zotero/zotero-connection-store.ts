// Users' Zotero connections and the OAuth requests that become them, in
// Postgres. Each belongs to its user alone (src/server/infrastructure/db/owner-scope.ts).
// The API key stays in this module and src/zotero/: what pages read is a
// ZoteroConnection, which holds no key.

import { and, eq, lte, or, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import type { ZoteroConnection } from "@/domain/zotero/zotero-setup.ts";
import { isEqualInConstantTime } from "@/server/infrastructure/crypto/hmac.ts";
import {
  getDb,
  inTransaction,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import {
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/infrastructure/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { ZoteroAccess } from "@/server/infrastructure/zotero/zotero-api.ts";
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

// Serialize replacements for the same user even before a Zotero row exists.
async function lockZoteroOwner(tx: Transaction, owner: UserId): Promise<void> {
  await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, owner))
    .for("no key update");
}

function readZoteroConnection(
  owner: UserId,
): Promise<ZoteroConnection | undefined> {
  return withAppErrors("readZoteroConnection", async () => {
    const [row] = await getDb()
      .select({
        username: zoteroConnections.username,
        writeAccess: zoteroConnections.writeAccess,
      })
      .from(zoteroConnections)
      .where(zoteroConnectionOwnedBy(owner));
    return row;
  });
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
  return withAppErrors("saveZoteroAuthorization", async () => {
    const secret = await sealZoteroSecret(request.secret, {
      kind: "authorization",
      owner,
      token: request.token,
    });
    await inTransaction(async (tx) => {
      await lockZoteroOwner(tx, owner);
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
  });
}

// The user's OAuth request for the token, which this ends, or undefined
// when they have none for it or it has expired.
function takeZoteroAuthorization(
  owner: UserId,
  token: string,
  now?: Date,
): Promise<ZoteroAuthorization | undefined> {
  return withAppErrors("takeZoteroAuthorization", () =>
    inTransaction(async (tx): Promise<ZoteroAuthorization | undefined> => {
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
    }),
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
  const earlierKey = await withAppErrors("saveZoteroConnection", async () => {
    const sealedApiKey = await sealZoteroSecret(apiKey, {
      kind: "connection",
      owner,
    });
    return inTransaction(async (tx): Promise<string | undefined> => {
      await lockZoteroOwner(tx, owner);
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
    });
  });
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
  const changed = await withAppErrors("endZoteroConnection", () =>
    inTransaction(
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
        await tx
          .delete(zoteroConnections)
          .where(zoteroConnectionOwnedBy(owner));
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
    ),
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
  readZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
};
