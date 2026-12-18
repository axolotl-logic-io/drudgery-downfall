// Users' Zotero connections and the OAuth requests that become them, in
// Postgres. Each belongs to its user alone (src/server/infrastructure/db/owner-scope.ts).
// The API key stays in this module and src/zotero/: what pages read is a
// ZoteroConnection, which holds no key.

import { and, eq, type SQL, sql } from "drizzle-orm";
import { getDb, inTransaction } from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import {
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/infrastructure/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { ZoteroAccess } from "@/server/infrastructure/zotero/zotero-api.ts";
import type { ZoteroConnection } from "@/shared/contracts/zotero/zotero-setup.ts";
import { parseGrimoireId, type UserId } from "@/shared/domain/ids.ts";

// How long a user has to approve access on Zotero's site.
const AUTHORIZATION_LIFETIME: SQL = sql`interval '1 hour'`;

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
// place of any earlier one of theirs.
function saveZoteroAuthorization(
  owner: UserId,
  request: {
    readonly token: string;
    readonly secret: string;
    readonly returnTo: string;
  },
): Promise<void> {
  return withAppErrors("saveZoteroAuthorization", () =>
    inTransaction(async (tx) => {
      await tx
        .delete(zoteroAuthorizations)
        .where(zoteroAuthorizationOwnedBy(owner));
      await tx
        .insert(zoteroAuthorizations)
        .values({ ...request, userId: owner });
    }),
  );
}

// The user's OAuth request for the token, which this ends, or undefined
// when they have none for it or it has expired.
function takeZoteroAuthorization(
  owner: UserId,
  token: string,
  now?: Date,
): Promise<{ readonly secret: string; readonly returnTo: string } | undefined> {
  return withAppErrors("takeZoteroAuthorization", async () => {
    const [row] = await getDb()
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
      return;
    }
    return { secret: row.secret, returnTo: row.returnTo };
  });
}

// Saves the user's connection with its key, in place of any earlier one,
// and answers the earlier key, which no longer serves.
async function saveZoteroConnection(
  owner: UserId,
  apiKey: string,
  access: ZoteroAccess,
): Promise<string | undefined> {
  const earlierKey = await withAppErrors("saveZoteroConnection", () =>
    inTransaction(async (tx) => {
      const [earlier] = await tx
        .select({ apiKey: zoteroConnections.apiKey })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner))
        .for("update");
      const connection = {
        apiKey,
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
      if (earlier === undefined || earlier.apiKey === apiKey) {
        return;
      }
      return earlier.apiKey;
    }),
  );
  expireReads({ accounts: [owner] });
  return earlierKey;
}

// Ends the user's connection, if it still has the key, and marks the
// collections of the lists in quests they own unavailable until a sync
// reaches them again. Answers whether it ended one.
async function endZoteroConnection(
  owner: UserId,
  apiKey: string,
): Promise<boolean> {
  const changed = await withAppErrors("endZoteroConnection", () =>
    inTransaction(async (tx) => {
      const ended = await tx
        .delete(zoteroConnections)
        .where(
          and(
            zoteroConnectionOwnedBy(owner),
            eq(zoteroConnections.apiKey, apiKey),
          ),
        )
        .returning({ zoteroUserId: zoteroConnections.zoteroUserId });
      const [connection] = ended;
      if (connection === undefined) {
        return;
      }
      return tx
        .update(zoteroPassages)
        .set({ unavailable: "access-ended" })
        .where(
          and(
            zoteroPassageOwnedBy(owner),
            eq(zoteroPassages.zoteroUserId, connection.zoteroUserId),
          ),
        )
        .returning({ questId: zoteroPassages.questId });
    }),
  );
  if (changed === undefined) {
    return false;
  }
  expireReads({
    accounts: [owner],
    quests: changed.flatMap(({ questId }) => parseGrimoireId(questId) ?? []),
  });
  return true;
}

export {
  endZoteroConnection,
  readZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
};
