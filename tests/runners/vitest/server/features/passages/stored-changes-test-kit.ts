// A shared grimoire's Tasks passage, and the JSON in passage_changes.inverse for
// it. One release writes that JSON and another reads it: a newer one after a
// deploy, and an older one after a rollback. So its keys stay as they are
// here, whatever the code calls the same things. StoredTask and the fixtures
// that use it spell them out, and must never follow a rename.
import { and, asc, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

interface StoredTask {
  readonly id: string;
  readonly grimoireId: string;
  readonly passageId: string;
  readonly position: number;
  readonly text: string;
  readonly taskNumber: number | null;
  readonly checkedOff: boolean;
  readonly checkedOffOn: string | null;
  readonly recurring: boolean;
  readonly cadence: Cadence;
  readonly createdAt: string;
  readonly movedAt: string | null;
  readonly recurringSince: string | null;
}

interface StoredChangesKit {
  readonly owner: User;
  readonly member: User;
  readonly grimoire: Grimoire;
  // A task as passage_changes stores it, at its place from 0.
  readonly storedTask: (place: number, text: string) => StoredTask;
  // Puts tasks in the passage, as a stored change left them.
  readonly putTasks: (...stored: readonly StoredTask[]) => Promise<void>;
  // The passage's tasks, as passage_changes stores them.
  readonly savedTasks: () => Promise<StoredTask[]>;
  // Makes a change as the owner, and answers its version.
  readonly change: (
    body: Parameters<typeof writePassageContents>[3],
  ) => Promise<number>;
  readonly storedChange: (version: number) => Promise<unknown>;
  // Undoes a change that another release stored, and answers what is then
  // stored for that change and for the Undo.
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

async function storedChangesKit(): Promise<StoredChangesKit> {
  const { owner, member, grimoire } = await sharedGrimoire();
  const { tasks: passage } = await startingPassages(owner.id, grimoire.id);

  async function change(
    body: Parameters<typeof writePassageContents>[3],
  ): Promise<number> {
    const written = await writePassageContents(
      owner.id,
      grimoire.id,
      passage.id,
      body,
    );
    requireTestCondition("version" in written, "The change was refused");
    return written.version;
  }

  async function storedChange(version: number): Promise<unknown> {
    const [row] = await getDb()
      .select({ inverse: passageChanges.inverse })
      .from(passageChanges)
      .where(
        and(
          eq(passageChanges.passageId, passage.id),
          eq(passageChanges.version, version),
        ),
      );
    return row?.inverse;
  }

  return {
    owner,
    member,
    grimoire,
    change,
    storedChange,
    storedTask: (place: number, text: string): StoredTask => ({
      id: crypto.randomUUID(),
      grimoireId: grimoire.id,
      passageId: passage.id,
      position: place,
      text,
      taskNumber: place + 1,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
      cadence: "daily",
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
            grimoireId: grimoire.id,
            passageId: passage.id,
            position: task.position,
            text: task.text,
            taskNumber: task.taskNumber,
            checkedOff: task.checkedOff,
            checkedOffOn: task.checkedOffOn,
            recurring: task.recurring,
            cadence: task.cadence,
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
        grimoireId: row.grimoireId,
        passageId: row.passageId,
        position: row.position,
        text: row.text,
        taskNumber: row.taskNumber,
        checkedOff: row.checkedOff,
        checkedOffOn: row.checkedOffOn,
        recurring: row.recurring,
        cadence: row.cadence,
        createdAt: row.createdAt.toISOString(),
        movedAt: row.movedAt?.toISOString() ?? null,
        recurringSince: row.recurringSince?.toISOString() ?? null,
      }));
    },
    undoStored: async (
      inverse: unknown,
    ): Promise<{ readonly change: unknown; readonly undo: unknown }> => {
      const db = getDb();
      await db
        .insert(passageChanges)
        .values({ passageId: passage.id, version: 1, inverse });
      await db
        .update(passages)
        .set({ version: 1 })
        .where(eq(passages.id, passage.id));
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
