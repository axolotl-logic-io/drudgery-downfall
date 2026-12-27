import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  StreakTaskPassage,
  StreakTaskPassages,
} from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { byPriority } from "@/server/shared/db/by-priority.ts";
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

function taskPassagesColumn(user: UserId): SQL<readonly StreakTaskPassage[]> {
  return readRows(TASK_PASSAGE_FIELDS, (select) =>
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
        byPriority(user, OPEN_GRIMOIRES.columns.id),
        OPEN_GRIMOIRES.columns.createdAt,
        OPEN_GRIMOIRES.columns.id,
        byPriority(user, passages.id),
        passages.position,
      ),
  );
}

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
  taskPassagesColumn,
  toStreakTaskPassages,
};
