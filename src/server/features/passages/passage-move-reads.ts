// The grimoires a task can be added or moved to, with their passages that hold
// tasks: the move dialogs offer the Active ones and the current one, and Quick
// Add offers the Active ones.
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
  // Null unless the grimoire is Active or the current one.
  readonly passages: readonly ListPassage[] | null;
};

interface MoveChoice extends MoveGrimoire {
  readonly passages: readonly ListPassage[];
}

// The move dialogs' choices, and every grimoire open to the user. Each of those
// can become a choice, so a read that shows the choices is kept with all of
// them (src/server/shared/db/read-cache.ts).
interface MoveChoices {
  readonly choices: readonly MoveChoice[];
  readonly open: readonly GrimoireId[];
}

const PASSAGES: SQL<readonly ListPassage[]> = readRows(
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
      .orderBy(asc(passages.position)),
);

const NEWEST_FIRST = [desc(grimoires.createdAt), asc(grimoires.id)] as const;

// Every grimoire open to the user, whatever its status, newest first, with the
// passages of those that are Active or the current one. toMoveChoices gives the
// choices.
function movesColumn(
  user: UserId,
  current: GrimoireId,
): SQL<readonly MoveRow[]> {
  const offered = sql`${IS_ACTIVE} or ${grimoires.id} = ${current}`;
  return readRows(
    { ...MOVE_FIELDS, passages: readWhen(offered, PASSAGES) },
    (select) =>
      select
        .from(grimoires)
        .where(grimoireOpenTo(user))
        .orderBy(...NEWEST_FIRST),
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

// The user's Active grimoires.
async function readActiveGrimoires(
  user: UserId,
): Promise<readonly MoveChoice[]> {
  "use cache";
  return await withAppErrors("readActiveGrimoires", async () => {
    const rows = await getDb()
      .select({ ...MOVE_FIELDS, passages: readWhen(IS_ACTIVE, PASSAGES) })
      .from(grimoires)
      .where(grimoireOpenTo(user))
      .orderBy(...NEWEST_FIRST);
    const { choices, open } = toMoveChoices(user, rows);
    keepRead(user, open);
    return choices;
  });
}

export { movesColumn, readActiveGrimoires, toMoveChoices };
