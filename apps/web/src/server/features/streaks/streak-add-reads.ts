// Home's destinations for a recurring task, in grimoire and passage order, as
// columns of Home's statement (src/server/features/home/home-reads.ts).
import { type SQL, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  StreakTaskPassage,
  StreakTaskPassages,
} from "@/domain/features/streaks/streak-task-passages.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRowsSql } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const TASK_PASSAGE_FIELDS = {
  questId: sql`q.id`.mapWith(quests.id),
  grimoireName: sql`q.name`.mapWith(quests.name),
  id: passages.id,
  name: passages.name,
} as const;

// All task lists in Active quests open to the user.
const TASK_PASSAGES_COLUMN: SQL<readonly StreakTaskPassage[]> = readRowsSql(
  TASK_PASSAGE_FIELDS,
  (columns) => sql`select ${columns}
  from ${passages}
  join open_quest q on q.id = ${passages.questId}
  where ${passages.questId} = ${ANY_ACTIVE_GRIMOIRE} and ${passages.type} = 'task'
  order by q.created_at, q.id, ${passages.position}`,
);

const LAST_ADDED_FIELDS = {
  cadence: tasks.cadence,
  listId: tasks.listId,
} as const;

type LastAdded = Row<typeof LAST_ADDED_FIELDS>;

// The list of the recurring task that the user added last with each cadence.
// The adding event identifies who added a task, including in shared quests.
// A task that moved counts toward its current list.
function lastAddedColumn(user: UserId): SQL<readonly LastAdded[]> {
  return readRowsSql(
    LAST_ADDED_FIELDS,
    (columns) => sql`select distinct on (${tasks.cadence}) ${columns}
    from ${tasks}
    join ${events} on ${events.source} = ${tasks.id}::text
      and ${events.questId} = ${tasks.questId}
      and ${events.event} = 'adding' and ${eventOwnedBy(user)}
    where ${tasks.recurring} and ${taskOpenTo(user)}
    order by ${tasks.cadence}, ${events.recordedAt} desc, ${tasks.id} desc`,
  );
}

// The task lists and each cadence's default: the list the user last added to,
// or else the first list.
function toStreakTaskPassages(
  choices: readonly StreakTaskPassage[],
  lastAdded: readonly LastAdded[],
): StreakTaskPassages {
  const [fallback] = choices;
  const defaults: Partial<Record<Cadence, PassageId>> = {};
  if (fallback !== undefined) {
    defaults.daily = fallback.id;
    defaults.weekly = fallback.id;
    defaults.monthly = fallback.id;
  }
  const offered = new Set(choices.map(({ id }) => id));
  for (const { cadence, listId } of lastAdded) {
    if (offered.has(listId)) {
      defaults[cadence] = listId;
    }
  }
  return { choices, defaults };
}

export {
  lastAddedColumn,
  TASK_PASSAGE_FIELDS,
  TASK_PASSAGES_COLUMN,
  toStreakTaskPassages,
};
