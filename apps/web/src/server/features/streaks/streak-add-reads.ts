// Home's destinations for a recurring task, in grimoire and passage order, as
// columns of Home's statement (src/server/features/home/home-reads.ts).
import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import {
  LEGACY_LIFE_TASKS_NAME,
  STARTING_TASKS_NAME,
} from "@/data/features/grimoires/grimoire-templates.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// All task lists in Active quests open to the user.
const TASK_PASSAGES_COLUMN: SQL<unknown> = jsonRows(sql`(
  select q.id as "questId", q.name as "grimoireName", ${passages.id},
         ${passages.name}, q.life, q.user_id as owner
  from ${passages}
  join open_quest q on q.id = ${passages.questId}
  where ${passages.questId} = ${ANY_ACTIVE_GRIMOIRE} and ${passages.type} = 'task'
  order by q.created_at, q.id, ${passages.position}
)`);

// The list of the recurring task that the user added last with each cadence.
// The adding event identifies who added a task, including in shared quests.
// A task that moved counts toward its current list.
function lastAddedColumn(user: UserId): SQL<unknown> {
  return jsonRows(sql`(
    select distinct on (${tasks.cadence}) ${tasks.cadence}, ${tasks.listId} as "listId"
    from ${tasks}
    join ${events} on ${events.source} = ${tasks.id}::text
      and ${events.questId} = ${tasks.questId}
      and ${events.event} = 'adding' and ${eventOwnedBy(user)}
    where ${tasks.recurring} and ${taskOpenTo(user)}
    order by ${tasks.cadence}, ${events.recordedAt} desc, ${tasks.id} desc
  )`);
}

const TASK_PASSAGES = z.array(
  z.object({
    questId: GRIMOIRE_ID,
    grimoireName: z.string(),
    id: PASSAGE_ID,
    name: z.string(),
    life: z.boolean(),
    owner: z.string(),
  }),
);

const LAST_ADDED = z.array(
  z.object({ cadence: z.enum(CADENCES), listId: PASSAGE_ID }),
);

// The task lists and each cadence's default: the list the user last added to,
// or else their Life's task list, or the first list.
function toStreakTaskPassages(
  user: UserId,
  columns: { readonly taskPassages: unknown; readonly lastAdded: unknown },
): StreakTaskPassages {
  const rows = TASK_PASSAGES.parse(columns.taskPassages);
  const choices = rows.map(({ questId, grimoireName, id, name }) => ({
    questId,
    grimoireName,
    id,
    name,
  }));
  // Existing Life passages can still have the original default name.
  const life = rows.find(
    ({ life: isLife, owner, name }) =>
      isLife &&
      owner === user &&
      (name === STARTING_TASKS_NAME || name === LEGACY_LIFE_TASKS_NAME),
  );
  const fallback = life ?? rows[0];
  const defaults: Partial<Record<Cadence, PassageId>> = {};
  if (fallback !== undefined) {
    defaults.daily = fallback.id;
    defaults.weekly = fallback.id;
    defaults.monthly = fallback.id;
  }
  const offered = new Set(choices.map(({ id }) => id));
  for (const { cadence, listId } of LAST_ADDED.parse(columns.lastAdded)) {
    if (offered.has(listId)) {
      defaults[cadence] = listId;
    }
  }
  return { choices, defaults };
}

export { lastAddedColumn, TASK_PASSAGES_COLUMN, toStreakTaskPassages };
