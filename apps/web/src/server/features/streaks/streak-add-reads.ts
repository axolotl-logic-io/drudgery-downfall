// Home's destinations for a recurring task, in grimoire and passage order, as
// columns of Home's statement (src/server/features/home/home-reads.ts).
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  StreakTaskPassage,
  StreakTaskPassages,
} from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const TASK_PASSAGE_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  grimoireName: OPEN_GRIMOIRES.columns.name,
  id: passages.id,
  name: passages.name,
} as const;

// All task passages in Active grimoires open to the user.
const TASK_PASSAGES_COLUMN: SQL<readonly StreakTaskPassage[]> = readRows(
  TASK_PASSAGE_FIELDS,
  (select) =>
    select
      .from(passages)
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(passages.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .where(
        and(inActiveGrimoire(passages.grimoireId), eq(passages.type, "task")),
      )
      .orderBy(
        OPEN_GRIMOIRES.columns.createdAt,
        OPEN_GRIMOIRES.columns.id,
        passages.position,
      ),
);

// The passage of the recurring task that the user added last, or null. The
// adding event identifies who added a task, including in shared grimoires. A
// task that moved counts toward its current passage.
function lastAddedColumn(user: UserId): SQL<PassageId | null> {
  return sql`${new QueryBuilder()
    .select({ passageId: tasks.passageId })
    .from(tasks)
    .innerJoin(
      events,
      and(
        eq(events.source, sql`${tasks.id}::text`),
        eq(events.grimoireId, tasks.grimoireId),
        eq(events.event, "adding"),
        eventOwnedBy(user),
      ),
    )
    .where(and(tasks.recurring, taskOpenTo(user)))
    .orderBy(desc(events.recordedAt), desc(tasks.id))
    .limit(1)}`;
}

// The task passages and the default among them: the passage the user last added
// a recurring task to, or else the first passage.
function toStreakTaskPassages(
  choices: readonly StreakTaskPassage[],
  lastAdded: PassageId | null,
): StreakTaskPassages {
  const offered = choices.find(({ id }) => id === lastAdded) ?? choices[0];
  return { choices, defaultId: offered?.id };
}

export {
  lastAddedColumn,
  TASK_PASSAGE_FIELDS,
  TASK_PASSAGES_COLUMN,
  toStreakTaskPassages,
};
