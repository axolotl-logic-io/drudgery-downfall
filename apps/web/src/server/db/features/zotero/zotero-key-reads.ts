// A user's Zotero connection with its API key, for the Zotero sync and the
// connection's own actions.

import type { ZoteroConnection } from "@/domain/features/zotero/zotero-setup.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { zoteroConnectionOwnedBy } from "@/server/db/shared/owner-scope.ts";
import { zoteroConnections } from "@/server/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { ZoteroKey } from "@/server/infrastructure/zotero/zotero-request.ts";
import { openZoteroSecret } from "@/server/infrastructure/zotero/zotero-secret.ts";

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
