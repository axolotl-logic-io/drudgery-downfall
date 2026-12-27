import { eq, not, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type {
  PriorityItem,
  PriorityKind,
  PriorityPairs,
} from "@/domain/features/priorities/priority-pair.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { ONE_OFF_FIELDS } from "@/server/features/inbox/one-off-reads.ts";
import { byPriority } from "@/server/shared/db/by-priority.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  activeTasks,
  CLOCK,
  clock,
  OPEN_GRIMOIRES,
  OPEN_IDS,
  openGrimoires,
} from "@/server/shared/db/open-grimoires.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import {
  decodeField,
  orNull,
  readObject,
  selectNamed,
} from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  NEW_PRIORITY,
  SETTLED_DEVIATION,
} from "@/shared/constants/priorities.ts";

type Pair = NonNullable<PriorityPairs[PriorityKind]>;

const IS_ACTIVE = eq(OPEN_GRIMOIRES.columns.status, "active");
const IS_UNFINISHED = or(tasks.recurring, not(tasks.checkedOff));

const TASK = orNull(readObject(ONE_OFF_FIELDS));

// Only items in the same scope are compared.
const ITEMS: Readonly<Record<PriorityKind, SQLWrapper>> = {
  task: activeTasks(
    selectNamed({
      id: tasks.id,
      name: tasks.text,
      grimoire: OPEN_GRIMOIRES.columns.name,
      passage: passages.name,
      task: TASK,
      scope: sql`''`,
    }),
    IS_UNFINISHED,
  ),
  passage: selectNamed({
    id: passages.id,
    name: passages.name,
    grimoire: OPEN_GRIMOIRES.columns.name,
    passage: sql`null`,
    task: sql`null`,
    scope: sql`${OPEN_GRIMOIRES.columns.id}::text`,
  })
    .from(passages)
    .innerJoin(
      OPEN_GRIMOIRES.table,
      eq(passages.grimoireId, OPEN_GRIMOIRES.columns.id),
    )
    .where(IS_ACTIVE),
  grimoire: selectNamed({
    id: OPEN_GRIMOIRES.columns.id,
    name: OPEN_GRIMOIRES.columns.name,
    grimoire: sql`null`,
    passage: sql`null`,
    task: sql`null`,
    scope: sql`''`,
  })
    .from(OPEN_GRIMOIRES.table)
    .where(IS_ACTIVE),
};

function ratedItems(user: UserId, kind: PriorityKind): SQL {
  return sql`(
    select item.*,
      coalesce(latest.rating, ${NEW_PRIORITY.rating}) as rating,
      coalesce(latest.deviation, ${NEW_PRIORITY.deviation}) as deviation,
      coalesce(latest.volatility, ${NEW_PRIORITY.volatility}) as volatility
    from (${ITEMS[kind]}) item
    left join lateral (
      select rating, deviation, volatility from ${priorityMatches}
      where user_id = ${user} and item_id = item.id
      order by id desc limit 1
    ) latest on true
  )`;
}

function pairItem(name: "a" | "b"): SQL {
  const item = sql.identifier(name);
  return sql`json_build_object(
    'id', ${item}.id, 'name', ${item}.name,
    'grimoire', ${item}.grimoire, 'passage', ${item}.passage,
    'task', ${item}.task
  )`;
}

function decodeItem(item: PriorityItem): PriorityItem {
  return { ...item, task: decodeField(TASK, item.task) };
}

function decodePair([first, second]: Pair): Pair {
  return [decodeItem(first), decodeItem(second)];
}

// Offers each pair once, until both ratings are settled. Prefers the item whose
// rating is least certain, against the item rated closest to it.
function pairColumn(user: UserId, kind: PriorityKind): SQL<Pair | null> {
  return sql`(
    with item as ${ratedItems(user, kind)}
    select json_build_array(${pairItem("a")}, ${pairItem("b")})
    from item a
    join item b on a.scope = b.scope and a.id < b.id
    where greatest(a.deviation, b.deviation) > ${SETTLED_DEVIATION}
      and not exists (
        select from ${priorityMatches}
        where user_id = ${user} and item_id = a.id and opponent_id = b.id
      )
    order by greatest(a.deviation, b.deviation) desc,
      abs(a.rating - b.rating), a.id, b.id
    limit 1
  )`.mapWith(decodePair);
}

function taskOrderColumn(user: UserId): SQL<readonly TaskId[]> {
  const ordered = activeTasks(selectNamed({ id: tasks.id }), IS_UNFINISHED, [
    byPriority(user, tasks.id),
    byPriority(user, OPEN_GRIMOIRES.columns.id),
    byPriority(user, passages.id),
  ]);
  return sql`array(${ordered})`;
}

async function readPriorityPairs(user: UserId): Promise<PriorityPairs> {
  "use cache";
  return await withAppErrors(
    "readPriorityPairs",
    async () => {
      const [row] = await getDb()
        .with(clock(), openGrimoires(user))
        .select({
          grimoireIds: sql<readonly GrimoireId[]>`array(${OPEN_IDS})`,
          task: pairColumn(user, "task"),
          passage: pairColumn(user, "passage"),
          grimoire: pairColumn(user, "grimoire"),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("The priorities read came back empty");
      }
      const { grimoireIds, ...pairs } = row;
      keepRead(user, grimoireIds);
      return pairs;
    },
    user,
  );
}

export { ratedItems, readPriorityPairs, taskOrderColumn };
