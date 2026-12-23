// Check-offs saved at a given moment, for server tests that read at fixed
// instants. A check-off write stamps the database's clock, so a test that
// reads at a fixed instant saves its check-offs through here instead.
import { eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/util/shared/local-date.ts";

interface CheckOff {
  readonly at: Date;
  readonly timeZone: string;
  readonly cadence?: Cadence;
}

// The task as a check-off names it: its id and its number.
function taskIdentity(task: Task): {
  readonly id: Task["id"];
  readonly number: number;
} {
  if (task.taskNumber === null) {
    throw new Error("The fixture has no task number");
  }
  return { id: task.id, number: task.taskNumber };
}

// Saves check-offs in chronological order, with the last showing on the task.
async function checkOffAt(
  user: User,
  grimoire: Grimoire,
  task: { readonly id: Task["id"]; readonly number: number },
  ...moments: readonly CheckOff[]
): Promise<void> {
  const last = moments.at(-1);
  if (last === undefined) {
    return;
  }
  const db = getDb();
  await db.insert(events).values(
    moments.map((moment) => ({
      userId: user.id,
      event: "checking-off",
      checkOffCadence: moment.cadence,
      grimoireId: grimoire.id,
      source: String(task.number),
      gainedAt: moment.at,
      recordedAt: moment.at,
    })),
  );
  await db
    .update(tasks)
    .set({
      checkedOff: true,
      checkedOffOn: localDate(last.at, last.timeZone),
    })
    .where(eq(tasks.id, task.id));
}

export { checkOffAt, taskIdentity };
