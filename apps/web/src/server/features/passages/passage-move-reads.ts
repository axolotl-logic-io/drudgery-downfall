// The quests a list item can be added or moved to, with their lists that hold
// items: the move dialogs offer the Active ones and the current one, and Quick
// Add offers the Active ones.
import { and, asc, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  PASSAGE_ID,
  PASSAGE_KIND,
} from "@/domain/features/passages/passage.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import {
  SHARING_COLUMNS,
  sharingOf,
} from "@/server/features/grimoires/grimoire-sharing.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { namedColumns } from "@/server/shared/db/json-columns.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const MOVE_ROWS = z.array(
  z.object({
    id: GRIMOIRE_ID,
    name: z.string(),
    active: z.boolean(),
    nextTaskNumber: z.number(),
    ownerId: z.string(),
    ownerName: z.string().nullable(),
    hasMembers: z.boolean(),
    passages: z.array(
      z.object({
        id: PASSAGE_ID,
        name: z.string(),
        type: PASSAGE_KIND,
        position: z.number(),
        version: z.number(),
      }),
    ),
  }),
);

// The move dialogs' choices, and every quest open to the user. Each of those
// can become a choice, so a read that shows the choices is kept with all of
// them (src/server/shared/db/read-cache.ts).
interface MoveChoices {
  readonly choices: readonly MoveGrimoire[];
  readonly open: readonly GrimoireId[];
}

const LISTS: SQL<unknown> = jsonRows(
  new QueryBuilder()
    .select(
      namedColumns({
        id: passages.id,
        name: passages.name,
        type: passages.type,
        position: passages.position,
        version: passages.version,
      }),
    )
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
// lists of those that are Active or the current one.
function moveQuery(user: UserId, current?: GrimoireId): SQL {
  const active = sql`${quests.status} = 'active'`;
  let offered = active;
  if (current !== undefined) {
    offered = sql`${active} or ${quests.id} = ${current}`;
  }
  return sql`${new QueryBuilder()
    .select(
      namedColumns({
        id: quests.id,
        name: quests.name,
        active,
        nextTaskNumber: quests.nextTaskNumber,
        ...SHARING_COLUMNS,
        passages: sql`case when ${offered} then ${LISTS} else '[]' end`,
      }),
    )
    .from(quests)
    .where(grimoireOpenTo(user))
    .orderBy(desc(quests.createdAt), asc(quests.id))}`;
}

// The move choices of a page of the current quest as one JSON column.
// toMoveChoices parses it.
function movesColumn(user: UserId, current: GrimoireId): SQL<unknown> {
  return jsonRows(moveQuery(user, current));
}

function toMoveChoices(
  user: UserId,
  column: unknown,
  current?: GrimoireId,
): MoveChoices {
  const rows = MOVE_ROWS.parse(column);
  return {
    choices: rows
      .filter(({ id, active }) => active || id === current)
      .map(({ ownerId, ownerName, hasMembers, ...quest }) => ({
        ...quest,
        sharing: sharingOf(user, { ownerId, ownerName, hasMembers }),
      })),
    open: rows.map(({ id }) => id),
  };
}

// The user's Active quests.
async function readActiveGrimoires(
  user: UserId,
): Promise<readonly MoveGrimoire[]> {
  "use cache";
  return await withAppErrors("readActiveGrimoires", async () => {
    const { rows } = await getDb().execute(moveQuery(user));
    const { choices, open } = toMoveChoices(user, rows);
    keepRead(user, open);
    return choices;
  });
}

export { movesColumn, readActiveGrimoires, toMoveChoices };
