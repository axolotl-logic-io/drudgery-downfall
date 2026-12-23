// The quests a list item can be added or moved to, with their lists that hold
// items: the move dialogs offer the Active ones and the current one, and Quick
// Add offers the Active ones.
import { and, asc, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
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
import {
  type Row,
  readRows,
  readStatement,
  readWhen,
} from "@/server/shared/db/read-rows.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const IS_ACTIVE: SQL<boolean> = sql`${quests.status} = 'active'`;

const MOVE_FIELDS = {
  id: quests.id,
  name: quests.name,
  active: IS_ACTIVE,
  nextTaskNumber: quests.nextTaskNumber,
  ...SHARING_COLUMNS,
} as const;

type MoveRow = Row<typeof MOVE_FIELDS> & {
  // Null unless the quest is Active or the current one.
  readonly passages: readonly Passage[] | null;
};

// The move dialogs' choices, and every quest open to the user. Each of those
// can become a choice, so a read that shows the choices is kept with all of
// them (src/server/shared/db/read-cache.ts).
interface MoveChoices {
  readonly choices: readonly MoveGrimoire[];
  readonly open: readonly GrimoireId[];
}

const LISTS: SQL<readonly Passage[]> = readRows(PASSAGE_FIELDS, (select) =>
  select
    .from(passages)
    .where(
      and(
        eq(passages.questId, quests.id),
        inArray(passages.type, LIST_PASSAGE_KIND.options),
      ),
    )
    .orderBy(asc(passages.position)),
);

// Every quest open to the user, whatever its status, newest first, with the
// lists of those that are Active or the current one. toMoveChoices gives the
// choices.
function movesColumn(
  user: UserId,
  current?: GrimoireId,
): SQL<readonly MoveRow[]> {
  const offered =
    current === undefined
      ? IS_ACTIVE
      : sql`${IS_ACTIVE} or ${quests.id} = ${current}`;
  return readRows(
    { ...MOVE_FIELDS, passages: readWhen(offered, LISTS) },
    (select) =>
      select
        .from(quests)
        .where(grimoireOpenTo(user))
        .orderBy(desc(quests.createdAt), asc(quests.id)),
  );
}

function toMoveChoices(user: UserId, rows: readonly MoveRow[]): MoveChoices {
  return {
    choices: rows.flatMap(
      ({ ownerId, ownerName, hasMembers, passages: lists, ...quest }) => {
        if (lists === null) {
          return [];
        }
        const sharing = sharingOf(user, { ownerId, ownerName, hasMembers });
        return [{ ...quest, passages: lists, sharing }];
      },
    ),
    open: rows.map(({ id }) => id),
  };
}

// The user's Active quests.
async function readActiveGrimoires(
  user: UserId,
): Promise<readonly MoveGrimoire[]> {
  "use cache";
  return await withAppErrors("readActiveGrimoires", async () => {
    const rows = await readStatement(
      getDb(),
      { moves: movesColumn(user) },
      (columns) => sql`select ${columns}`,
    );
    const { choices, open } = toMoveChoices(
      user,
      rows.flatMap(({ moves }) => moves),
    );
    keepRead(user, open);
    return choices;
  });
}

export { movesColumn, readActiveGrimoires, toMoveChoices };
