import { and, eq, type SQL } from "drizzle-orm";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { recentCheckOffs } from "@/rules/features/streaks/streaks.ts";
import { checkOffsColumn, SINCE } from "@/server/features/passages/item-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";

type HabitRow = Task & Pick<ItemHistory, "since" | "checkOffs">;

/** The habits of the goal that the query reads, each with every day it was done. */
function habitsColumn(user: UserId): SQL<readonly HabitRow[]> {
  const fields = { ...TASK_FIELDS, since: SINCE, checkOffs: checkOffsColumn(user) };
  return readRows(fields, (select) =>
    select
      .from(tasks)
      .where(and(eq(tasks.goalId, goals.id), tasks.recurring, taskOpenTo(user)))
      .orderBy(tasks.position, tasks.id),
  );
}

/** Lists the days that the goal's page shows, and counts the streak before them. */
function recentHabits(rows: readonly HabitRow[], today: LocalDate): readonly HabitRecord[] {
  return rows.map(({ since, checkOffs, ...habit }) => ({
    habit,
    since,
    ...recentCheckOffs(habit, checkOffs, today, STREAK_TABLE_DAYS),
  }));
}

/** Lists every day, so there is no streak before them. */
function wholeHabits(rows: readonly HabitRow[]): readonly HabitRecord[] {
  return rows.map(({ since, checkOffs, ...habit }) => ({
    habit,
    since,
    days: checkOffs,
    earlier: { before: checkOffs[0]?.date ?? since, length: 0 },
  }));
}

export type { HabitRow };
export { habitsColumn, recentHabits, wholeHabits };
