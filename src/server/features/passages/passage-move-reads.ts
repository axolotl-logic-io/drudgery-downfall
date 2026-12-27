import { and, asc, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  type ListPassage,
  type ListPassageKind,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  SHARING_COLUMNS,
  sharingOf,
} from "@/server/features/grimoires/grimoire-sharing.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { byPriority } from "@/server/shared/db/by-priority.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { type Row, readRows, readWhen } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const IS_ACTIVE: SQL<boolean> = sql`${grimoires.status} = 'active'`;

const MOVE_FIELDS = {
  id: grimoires.id,
  name: grimoires.name,
  active: IS_ACTIVE,
  nextTaskNumber: grimoires.nextTaskNumber,
  ...SHARING_COLUMNS,
} as const;

type MoveRow = Row<typeof MOVE_FIELDS> & {
  readonly passages: readonly ListPassage[] | null;
};

interface MoveChoice extends MoveGrimoire {
  readonly passages: readonly ListPassage[];
}

interface MoveChoices {
  readonly choices: readonly MoveChoice[];
  readonly open: readonly GrimoireId[];
}

function passagesColumn(user: UserId): SQL<readonly ListPassage[]> {
  return readRows(
    { ...PASSAGE_FIELDS, type: sql<ListPassageKind>`${passages.type}` },
    (select) =>
      select
        .from(passages)
        .where(
          and(
            eq(passages.grimoireId, grimoires.id),
            inArray(passages.type, LIST_PASSAGE_KIND.options),
          ),
        )
        .orderBy(byPriority(user, passages.id), asc(passages.position)),
  );
}

function grimoireOrder(user: UserId): readonly SQL[] {
  return [
    byPriority(user, grimoires.id),
    desc(grimoires.createdAt),
    asc(grimoires.id),
  ];
}

function movesColumn(
  user: UserId,
  current?: GrimoireId,
): SQL<readonly MoveRow[]> {
  const offered =
    current === undefined
      ? IS_ACTIVE
      : sql`${IS_ACTIVE} or ${grimoires.id} = ${current}`;
  return readRows(
    { ...MOVE_FIELDS, passages: readWhen(offered, passagesColumn(user)) },
    (select) =>
      select
        .from(grimoires)
        .where(grimoireOpenTo(user))
        .orderBy(...grimoireOrder(user)),
  );
}

function toMoveChoices(user: UserId, rows: readonly MoveRow[]): MoveChoices {
  return {
    choices: rows.flatMap(
      ({ ownerId, ownerName, hasMembers, passages: held, ...grimoire }) => {
        if (held === null) {
          return [];
        }
        const sharing = sharingOf(user, { ownerId, ownerName, hasMembers });
        return [{ ...grimoire, passages: held, sharing }];
      },
    ),
    open: rows.map(({ id }) => id),
  };
}

async function readActiveGrimoires(
  user: UserId,
): Promise<readonly MoveChoice[]> {
  "use cache";
  return await withAppErrors(
    "readActiveGrimoires",
    async () => {
      const rows = await getDb()
        .select({
          ...MOVE_FIELDS,
          passages: readWhen(IS_ACTIVE, passagesColumn(user)),
        })
        .from(grimoires)
        .where(grimoireOpenTo(user))
        .orderBy(...grimoireOrder(user));
      const { choices, open } = toMoveChoices(user, rows);
      keepRead(user, open);
      return choices;
    },
    user,
  );
}

export { movesColumn, readActiveGrimoires, toMoveChoices };
