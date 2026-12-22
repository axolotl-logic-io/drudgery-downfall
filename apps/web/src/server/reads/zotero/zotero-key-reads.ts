// A user's Zotero connection with its API key, read for the Zotero sync and
// the connection's own actions.

import type { UserId } from "@/domain/ids.ts";
import type { ZoteroConnection } from "@/domain/zotero/zotero-setup.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { zoteroConnectionOwnedBy } from "@/server/infrastructure/db/owner-scope.ts";
import { zoteroConnections } from "@/server/infrastructure/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { ZoteroKey } from "@/server/infrastructure/zotero/zotero-api.ts";
import { openZoteroSecret } from "@/server/infrastructure/zotero/zotero-secret.ts";

// The connection with its key, for src/server/writes/zotero/zotero-sync.ts and
// the connection's own actions alone.
interface ZoteroConnectionKey extends ZoteroConnection, ZoteroKey {}

function readZoteroKey(
  owner: UserId,
): Promise<ZoteroConnectionKey | undefined> {
  return withAppErrors(
    "readZoteroKey",
    async (): Promise<ZoteroConnectionKey | undefined> => {
      const [row] = await getDb()
        .select({
          username: zoteroConnections.username,
          writeAccess: zoteroConnections.writeAccess,
          apiKey: zoteroConnections.apiKey,
          zoteroUserId: zoteroConnections.zoteroUserId,
        })
        .from(zoteroConnections)
        .where(zoteroConnectionOwnedBy(owner));
      if (row === undefined) {
        return undefined;
      }
      const apiKey = await openZoteroSecret(row.apiKey, {
        kind: "connection",
        owner,
      });
      return { ...row, apiKey };
    },
  );
}

export type { ZoteroConnectionKey };
export { readZoteroKey };
