import { asc, eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { localDate } from "@/shared/local-date.ts";

interface CheckOff {
  readonly at: Date;
  readonly timeZone: string;
  readonly cadence?: Cadence;
}

function taskIdentity(task: Task): {
  readonly id: Task["id"];
  readonly number: number;
} {
  if (task.taskNumber === null) {
    throw new Error("The task has no number");
  }
  return { id: task.id, number: task.taskNumber };
}

/** Stores past check-offs. Each hits the monster that the user fought then. */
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
  const stays = await db
    .select({
      skirmishId: skirmishes.id,
      from: skirmishFighters.joinedAt,
      until: skirmishes.endedAt,
    })
    .from(skirmishFighters)
    .innerJoin(skirmishes, eq(skirmishes.id, skirmishFighters.skirmishId))
    .where(eq(skirmishFighters.userId, user.id))
    .orderBy(asc(skirmishFighters.joinedAt));
  await db.insert(events).values(
    moments.map((moment) => ({
      userId: user.id,
      event: "checking-off",
      checkOffCadence: moment.cadence,
      grimoireId: grimoire.id,
      source: String(task.number),
      gainedAt: moment.at,
      recordedAt: moment.at,
      skirmishId: stays.findLast(
        ({ from, until }) => from <= moment.at && (until === null || moment.at <= until),
      )?.skirmishId,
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
