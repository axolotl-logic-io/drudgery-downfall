import { and, desc, eq } from "drizzle-orm";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { GrimoireStatus } from "@/domain/grimoires/grimoire-status.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

interface GrimoireRow {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly status: GrimoireStatus;
  readonly startingContext: string | null;
  readonly life: boolean;
}

// The columns a quest is read from: only the fields a Grimoire needs.
const GRIMOIRE_COLUMNS: {
  readonly startingContext: typeof quests.startingContext;
  readonly status: typeof quests.status;
  readonly id: typeof quests.id;
  readonly name: typeof quests.name;
  readonly createdAt: typeof quests.createdAt;
  readonly life: typeof quests.life;
} = {
  startingContext: quests.startingContext,
  status: quests.status,
  id: quests.id,
  name: quests.name,
  createdAt: quests.createdAt,
  life: quests.life,
};

// Rows as quests, as viewer reads them. A row whose id is not a UUID is
// skipped, though the uuid column never holds one.
function toGrimoires(
  viewer: UserId,
  rows: readonly (GrimoireRow & SharingRow)[],
): Grimoire[] {
  return rows.flatMap((row) => {
    const questId = parseGrimoireId(row.id);
    if (questId === undefined) {
      return [];
    }
    return [
      {
        id: questId,
        name: row.name,
        startingContext: row.startingContext ?? undefined,
        createdAt: row.createdAt,
        status: row.status,
        life: row.life,
        sharing: sharingOf(viewer, row),
      },
    ];
  });
}

// The quest with this id, or undefined if the id is malformed, unknown or
// not open to the user.
async function getGrimoire(
  user: UserId,
  id: string,
): Promise<Grimoire | undefined> {
  const questId = parseGrimoireId(id);
  if (questId === undefined) {
    return undefined;
  }
  return await readGrimoire(user, questId);
}

async function readGrimoire(
  user: UserId,
  questId: GrimoireId,
): Promise<Grimoire | undefined> {
  "use cache";
  keepRead(user, [questId]);
  const [quest] = await withAppErrors("getQuest", async () =>
    toGrimoires(
      user,
      await getDb()
        .select({ ...GRIMOIRE_COLUMNS, ...SHARING_COLUMNS })
        .from(quests)
        .where(and(eq(quests.id, questId), grimoireOpenTo(user))),
    ),
  );
  return quest;
}

// The quests open to the user, their own and those they are a member of,
// newest first.
async function listGrimoires(user: UserId): Promise<Grimoire[]> {
  "use cache";
  const found = await withAppErrors("listQuests", async () =>
    toGrimoires(
      user,
      await getDb()
        .select({ ...GRIMOIRE_COLUMNS, ...SHARING_COLUMNS })
        .from(quests)
        .where(grimoireOpenTo(user))
        .orderBy(desc(quests.createdAt)),
    ),
  );
  keepRead(
    user,
    found.map(({ id }) => id),
  );
  return found;
}

export { GRIMOIRE_COLUMNS, getGrimoire, listGrimoires, toGrimoires };
