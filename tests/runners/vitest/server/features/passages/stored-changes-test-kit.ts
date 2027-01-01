// One release reads the JSON that another wrote.
import { and, asc, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

interface StoredTask {
  readonly id: string;
  readonly goalId: string;
  readonly passageId: string;
  readonly labelId: string | null;
  readonly position: number;
  readonly text: string;
  readonly taskNumber: number | null;
  readonly checkedOff: boolean;
  readonly checkedOffOn: string | null;
  readonly recurring: boolean;
  readonly days: readonly number[];
  readonly aimTimes: number;
  readonly cadence: Cadence;
  readonly scheduledSince: string | null;
  readonly createdAt: string;
  readonly movedAt: string | null;
  readonly recurringSince: string | null;
}

interface StoredChangesKit {
  readonly owner: User;
  readonly member: User;
  readonly goal: Goal;
  readonly storedTask: (place: number, text: string) => StoredTask;
  readonly putTasks: (...stored: readonly StoredTask[]) => Promise<void>;
  readonly savedTasks: () => Promise<StoredTask[]>;
  readonly change: (body: Parameters<typeof writePassageContents>[3]) => Promise<number>;
  readonly storedChange: (version: number) => Promise<unknown>;
  readonly undoStored: (
    inverse: unknown,
  ) => Promise<{ readonly change: unknown; readonly undo: unknown }>;
}

function instant(saved: string | null): Date | null {
  if (saved === null) {
    return null;
  }
  return new Date(saved);
}

async function storedChangesKit(kind: "habits" | "tasks" = "tasks"): Promise<StoredChangesKit> {
  const { owner, member, goal } = await sharedGoal();
  const { [kind]: passage } = await startingPassages(owner.id, goal.id);

  async function change(body: Parameters<typeof writePassageContents>[3]): Promise<number> {
    const written = await writePassageContents(owner.id, goal.id, passage.id, body);
    requireTestCondition("version" in written, "The change was refused");
    return written.version;
  }

  async function storedChange(version: number): Promise<unknown> {
    const [row] = await getDb()
      .select({ inverse: passageChanges.inverse })
      .from(passageChanges)
      .where(and(eq(passageChanges.passageId, passage.id), eq(passageChanges.version, version)));
    return row?.inverse;
  }

  return {
    owner,
    member,
    goal,
    change,
    storedChange,
    storedTask: (place: number, text: string): StoredTask => ({
      id: crypto.randomUUID(),
      goalId: goal.id,
      passageId: passage.id,
      labelId: null,
      position: place,
      text,
      taskNumber: place + 1,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
      days: EVERY_DAY,
      aimTimes: 1,
      cadence: "daily",
      scheduledSince: null,
      createdAt: "2026-11-02T08:30:15.123Z",
      movedAt: null,
      recurringSince: null,
    }),
    putTasks: async (...stored): Promise<void> => {
      await getDb()
        .insert(tasks)
        .values(
          stored.map((task) => ({
            id: TASK_ID.parse(task.id),
            goalId: goal.id,
            passageId: passage.id,
            position: task.position,
            text: task.text,
            taskNumber: task.taskNumber,
            checkedOff: task.checkedOff,
            checkedOffOn: task.checkedOffOn,
            recurring: task.recurring,
            days: [...task.days],
            aimTimes: task.aimTimes,
            cadence: task.cadence,
            scheduledSince: instant(task.scheduledSince),
            createdAt: new Date(task.createdAt),
            recurringSince: instant(task.recurringSince),
          })),
        );
    },
    savedTasks: async (): Promise<StoredTask[]> => {
      const rows = await getDb()
        .select()
        .from(tasks)
        .where(eq(tasks.passageId, passage.id))
        .orderBy(asc(tasks.position));
      return rows.map((row) => ({
        id: row.id,
        goalId: row.goalId,
        passageId: row.passageId,
        labelId: row.labelId,
        position: row.position,
        text: row.text,
        taskNumber: row.taskNumber,
        checkedOff: row.checkedOff,
        checkedOffOn: row.checkedOffOn,
        recurring: row.recurring,
        days: row.days,
        aimTimes: row.aimTimes,
        cadence: row.cadence,
        scheduledSince: row.scheduledSince?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
        movedAt: row.movedAt?.toISOString() ?? null,
        recurringSince: row.recurringSince?.toISOString() ?? null,
      }));
    },
    undoStored: async (
      inverse: unknown,
    ): Promise<{ readonly change: unknown; readonly undo: unknown }> => {
      const db = getDb();
      await db.insert(passageChanges).values({ passageId: passage.id, version: 1, inverse });
      await db.update(passages).set({ version: 1 }).where(eq(passages.id, passage.id));
      const undone = await change({ kind: "undo", version: 1 });
      return {
        change: await storedChange(1),
        undo: await storedChange(undone),
      };
    },
  };
}

export type { StoredChangesKit, StoredTask };
export { storedChangesKit };
