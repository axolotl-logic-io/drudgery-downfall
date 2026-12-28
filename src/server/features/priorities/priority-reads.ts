import { and, desc, eq, not, or, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type {
  PriorityPair,
  RankedTask,
} from "@/domain/features/priorities/priority-pair.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { ONE_OFF_FIELDS } from "@/server/features/inbox/one-off-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/grimoire-read-cache.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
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
  readObject,
  readRows,
  selectNamed,
} from "@/server/shared/db/read-rows.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  NEW_PRIORITY,
  SETTLED_DEVIATION,
} from "@/shared/constants/priorities.ts";

const IS_UNFINISHED = or(tasks.recurring, not(tasks.checkedOff));

const TASK = readObject(ONE_OFF_FIELDS);

const ITEMS = activeTasks(
  selectNamed({ id: tasks.id, task: TASK }),
  IS_UNFINISHED,
);

function ratedItems(user: UserId): SQL {
  return sql`(
    select item.*,
      coalesce(latest.rating, ${NEW_PRIORITY.rating}) as rating,
      coalesce(latest.deviation, ${NEW_PRIORITY.deviation}) as deviation,
      coalesce(latest.volatility, ${NEW_PRIORITY.volatility}) as volatility
    from (${ITEMS}) item
    left join lateral (
      select rating, deviation, volatility from ${priorityMatches}
      where user_id = ${user} and item_id = item.id
      order by id desc limit 1
    ) latest on true
  )`;
}

function decodePair([first, second]: PriorityPair): PriorityPair {
  return [decodeField(TASK, first), decodeField(TASK, second)];
}

// Offers each pair once, until both ratings are settled. Prefers the task whose
// rating is least certain, against the task rated closest to it.
function pairColumn(user: UserId): SQL<PriorityPair | null> {
  return sql`(
    with item as ${ratedItems(user)}
    select json_build_array(a.task, b.task)
    from item a
    join item b on a.id < b.id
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

function latest(user: UserId, value: "rating" | "volatility"): SQL<number> {
  const saved = new QueryBuilder()
    .select({ value: priorityMatches[value] })
    .from(priorityMatches)
    .where(
      and(
        eq(priorityMatches.userId, user),
        eq(priorityMatches.itemId, tasks.id),
      ),
    )
    .orderBy(desc(priorityMatches.id))
    .limit(1);
  return sql`coalesce((${saved}), ${NEW_PRIORITY[value]})`;
}

// Tasks with the same rating stay in the order of their grimoires and passages.
function rankingColumn(user: UserId): SQL<readonly RankedTask[]> {
  const rating = latest(user, "rating");
  return readRows(
    {
      ...ONE_OFF_FIELDS,
      checkedOff: checkedOffOnDate(OPEN_GRIMOIRES.columns.today),
      rating,
      volatility: latest(user, "volatility"),
    },
    (select) => activeTasks(select, IS_UNFINISHED, [sql`${rating} desc`]),
  );
}

interface PrioritiesRead {
  readonly pair: PriorityPair | null;
  readonly ranking: readonly RankedTask[];
}

async function readPriorities(user: UserId): Promise<PrioritiesRead> {
  "use cache";
  return await withAppErrors(
    "readPriorities",
    async () => {
      const [row] = await getDb()
        .with(clock(), openGrimoires(user))
        .select({
          secondsLeft: SOONEST_MIDNIGHT,
          grimoireIds: sql<readonly GrimoireId[]>`array(${OPEN_IDS})`,
          pair: pairColumn(user),
          ranking: rankingColumn(user),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("The priorities read came back empty");
      }
      const { secondsLeft, grimoireIds, pair, ranking } = row;
      keepRead(user, grimoireIds, { secondsLeft: secondsLeft ?? undefined });
      return { pair, ranking };
    },
    user,
  );
}

export { ratedItems, readPriorities };
