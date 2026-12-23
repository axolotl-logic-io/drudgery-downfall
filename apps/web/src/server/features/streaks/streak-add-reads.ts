// Home's destinations for a recurring task, in grimoire and passage order, as
// columns of Home's statement (src/server/features/home/home-reads.ts).
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  StreakTaskPassage,
  StreakTaskPassages,
} from "@/domain/features/streaks/streak-task-passages.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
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

const LAST_ADDED_FIELDS = {
  cadence: tasks.cadence,
  passageId: tasks.passageId,
} as const;

type LastAdded = Row<typeof LAST_ADDED_FIELDS>;

// The passage of the recurring task that the user added last with each cadence.
// The adding event identifies who added a task, including in shared grimoires.
// A task that moved counts toward its current passage.
function lastAddedColumn(user: UserId): SQL<readonly LastAdded[]> {
  const lastAdded = new QueryBuilder()
    .selectDistinctOn([tasks.cadence], LAST_ADDED_FIELDS)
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
    .orderBy(tasks.cadence, desc(events.recordedAt), desc(tasks.id))
    .as("last_added");
  // A select from one table names its columns without their table, so the same
  // fields read them from last_added.
  return readRows(LAST_ADDED_FIELDS, (select) => select.from(lastAdded));
}

// The task passages and each cadence's default: the passage the user last added
// to, or else the first passage.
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
  for (const { cadence, passageId } of lastAdded) {
    if (offered.has(passageId)) {
      defaults[cadence] = passageId;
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
