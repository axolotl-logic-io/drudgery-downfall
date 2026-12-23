// The owner's Zotero connection with its API key. The key stays sealed
// beside other rows, and opens only where a request to Zotero needs it.

import { and, eq } from "drizzle-orm";
import type { ZoteroConnection } from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroKey } from "@/server/features/zotero/api/zotero-request.ts";
import { openZoteroSecret } from "@/server/features/zotero/api/zotero-secret.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireOwnedBy,
  zoteroConnectionOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroConnections } from "@/server/shared/db/tables/zotero.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface SealedConnection extends ZoteroConnection {
  readonly zoteroUserId: string;
  readonly sealedKey: string;
}

type SealedColumns = Pick<
  typeof zoteroConnections,
  "username" | "zoteroUserId"
> & { readonly sealedKey: typeof zoteroConnections.apiKey };

const SEALED_CONNECTION: SealedColumns = {
  username: zoteroConnections.username,
  zoteroUserId: zoteroConnections.zoteroUserId,
  sealedKey: zoteroConnections.apiKey,
};

function openConnection(
  owner: UserId,
  { sealedKey, ...connection }: SealedConnection,
): Promise<ZoteroConnection & ZoteroKey> {
  return withAppErrors("openConnection", async () => ({
    ...connection,
    apiKey: await openZoteroSecret(sealedKey, { kind: "connection", owner }),
  }));
}

// The user's connection with its key open, or undefined when they have none.
async function readZoteroKey(
  owner: UserId,
): Promise<(ZoteroConnection & ZoteroKey) | undefined> {
  const [connection] = await withAppErrors("readZoteroKey", () =>
    getDb()
      .select(SEALED_CONNECTION)
      .from(zoteroConnections)
      .where(zoteroConnectionOwnedBy(owner)),
  );
  if (connection === undefined) {
    return undefined;
  }
  return openConnection(owner, connection);
}

// The connection an import into the owner's quest reads through, or
// undefined when they have none. "missing" when the quest isn't theirs.
async function readImportConnection(
  owner: UserId,
  questId: GrimoireId,
): Promise<SealedConnection | undefined | "missing"> {
  const [row] = await withAppErrors("readImportConnection", () =>
    getDb()
      .select({ connection: SEALED_CONNECTION })
      .from(quests)
      .leftJoin(zoteroConnections, zoteroConnectionOwnedBy(owner))
      .where(and(eq(quests.id, questId), grimoireOwnedBy(owner))),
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
  SEALED_CONNECTION,
};
