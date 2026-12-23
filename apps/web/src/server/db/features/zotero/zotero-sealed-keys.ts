// The owner's Zotero connection with its API key still sealed, for work that
// reads it beside other rows or ends it later. The key opens only where a
// request to Zotero needs it.

import { and, eq } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroConnectionKey } from "@/server/db/features/zotero/zotero-key-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import {
  grimoireOwnedBy,
  zoteroConnectionOwnedBy,
} from "@/server/db/shared/owner-scope.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { zoteroConnections } from "@/server/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { openZoteroSecret } from "@/server/infrastructure/zotero/zotero-secret.ts";

interface SealedConnection extends Omit<ZoteroConnectionKey, "apiKey"> {
  readonly sealedKey: string;
}

type SealedColumns = Pick<
  typeof zoteroConnections,
  "username" | "writeAccess" | "zoteroUserId"
> & { readonly sealedKey: typeof zoteroConnections.apiKey };

const SEALED_CONNECTION: SealedColumns = {
  username: zoteroConnections.username,
  writeAccess: zoteroConnections.writeAccess,
  zoteroUserId: zoteroConnections.zoteroUserId,
  sealedKey: zoteroConnections.apiKey,
};

function openConnection(
  owner: UserId,
  { sealedKey, ...connection }: SealedConnection,
): Promise<ZoteroConnectionKey> {
  return withAppErrors(
    "openConnection",
    async (): Promise<ZoteroConnectionKey> => ({
      ...connection,
      apiKey: await openZoteroSecret(sealedKey, { kind: "connection", owner }),
    }),
  );
}

// The connection an import into the owner's quest reads through, or
// undefined when they have none. "missing" when the quest isn't theirs.
function readImportConnection(
  owner: UserId,
  questId: GrimoireId,
): Promise<SealedConnection | undefined | "missing"> {
  return withAppErrors(
    "readImportConnection",
    async (): Promise<SealedConnection | undefined | "missing"> => {
      const [row] = await getDb()
        .select({ connection: SEALED_CONNECTION })
        .from(quests)
        .leftJoin(zoteroConnections, zoteroConnectionOwnedBy(owner))
        .where(and(eq(quests.id, questId), grimoireOwnedBy(owner)));
      if (row === undefined) {
        return "missing";
      }
      return row.connection ?? undefined;
    },
  );
}

export type { SealedConnection };
export { openConnection, readImportConnection, SEALED_CONNECTION };
