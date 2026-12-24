// The owner's Zotero connection with its API key. The key stays sealed
// beside other rows, and opens only where a request to Zotero needs it.

import { and, eq } from "drizzle-orm";
import type { ZoteroConnection } from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroKey } from "@/server/features/zotero/api/zotero-request.ts";
import {
  openZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireOwnedBy,
  zoteroConnectionOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroConnections } from "@/server/shared/db/tables/zotero.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const SEALED_CONNECTION_FIELDS = {
  username: zoteroConnections.username,
  zoteroUserId: zoteroConnections.zoteroUserId,
  sealedKey: zoteroConnections.apiKey,
} as const;
type SealedConnection = Row<typeof SEALED_CONNECTION_FIELDS>;
type OpenConnection = ZoteroConnection & ZoteroKey;

// The connection with its key open. Undefined, and logged, when this
// deployment can't open the key, as after SESSION_SECRET changed: the
// connection is no use until the user connects again.
function openConnection(
  owner: UserId,
  { sealedKey, ...connection }: SealedConnection,
): Promise<OpenConnection | undefined> {
  const operation = "openConnection";
  return withAppErrors(
    operation,
    async (): Promise<OpenConnection | undefined> => {
      try {
        const apiKey = await openZoteroSecret(sealedKey, {
          kind: "connection",
          owner,
        });
        return { ...connection, apiKey };
      } catch (error) {
        if (error instanceof ZoteroSecretError) {
          logFailure("zotero-error", "access-ended", operation, error);
          return undefined;
        }
        throw error;
      }
    },
  );
}

// The user's connection with its key open, or undefined when they have none
// or its key can't be opened.
async function readZoteroKey(
  owner: UserId,
): Promise<OpenConnection | undefined> {
  const [connection] = await withAppErrors("readZoteroKey", () =>
    getDb()
      .select(SEALED_CONNECTION_FIELDS)
      .from(zoteroConnections)
      .where(zoteroConnectionOwnedBy(owner)),
  );
  if (connection === undefined) {
    return undefined;
  }
  return openConnection(owner, connection);
}

// The connection an import into the owner's grimoire reads through, or
// undefined when they have none. "missing" when the grimoire isn't theirs.
async function readImportConnection(
  owner: UserId,
  grimoireId: GrimoireId,
): Promise<SealedConnection | undefined | "missing"> {
  const [row] = await withAppErrors("readImportConnection", () =>
    getDb()
      .select({ connection: SEALED_CONNECTION_FIELDS })
      .from(grimoires)
      .leftJoin(zoteroConnections, zoteroConnectionOwnedBy(owner))
      .where(and(eq(grimoires.id, grimoireId), grimoireOwnedBy(owner))),
  );
  if (row === undefined) {
    return "missing";
  }
  return row.connection ?? undefined;
}

export type { SealedConnection };
export {
  openConnection,
  readImportConnection,
  readZoteroKey,
  SEALED_CONNECTION_FIELDS,
};
