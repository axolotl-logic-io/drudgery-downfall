import { and, eq } from "drizzle-orm";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/server/features/grimoires/grimoire-sharing.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The first column must never be null: Drizzle gives null for all of a left
// join's fields when the first one is.
const GRIMOIRE_FIELDS = {
  id: grimoires.id,
  motivation: grimoires.motivation,
  status: grimoires.status,
  name: grimoires.name,
  createdAt: grimoires.createdAt,
} as const;

function toGrimoire(
  viewer: UserId,
  row: Row<typeof GRIMOIRE_FIELDS> & SharingRow,
): Grimoire {
  return {
    id: row.id,
    name: row.name,
    motivation: row.motivation ?? undefined,
    createdAt: row.createdAt,
    status: row.status,
    sharing: sharingOf(viewer, row),
  };
}

async function getGrimoire(
  user: UserId,
  id: string,
): Promise<Grimoire | undefined> {
  const grimoireId = GRIMOIRE_ID.safeParse(id).data;
  if (grimoireId === undefined) {
    return undefined;
  }
  return await readGrimoire(user, grimoireId);
}

async function readGrimoire(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<Grimoire | undefined> {
  "use cache";
  keepRead(user, [grimoireId]);
  const [row] = await withAppErrors("readGrimoire", () =>
    getDb()
      .select({ ...GRIMOIRE_FIELDS, ...SHARING_COLUMNS })
      .from(grimoires)
      .where(and(eq(grimoires.id, grimoireId), grimoireOpenTo(user))),
  );
  return row && toGrimoire(user, row);
}

export { GRIMOIRE_FIELDS, getGrimoire, toGrimoire };
