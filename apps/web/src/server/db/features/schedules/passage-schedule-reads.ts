// One passage's schedules, which its settings list.
import { and, asc, eq } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
} from "@/domain/schedules/passage-schedule.ts";
import { readPassage } from "@/server/db/features/passages/passage-reads.ts";
import { type Database, getDb } from "@/server/db/shared/client.ts";
import type { PassageAddress } from "@/server/db/shared/grimoire-write-lock.ts";
import { passageScheduleOpenTo } from "@/server/db/shared/owner-scope.ts";
import { passageSchedules } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// The schedules of a passage open to user, in start-time order.
async function schedulesOf(
  db: Database,
  user: UserId,
  { listId }: PassageAddress,
): Promise<readonly PassageSchedule[]> {
  const rows = await db
    .select({
      id: passageSchedules.id,
      days: passageSchedules.days,
      startMinute: passageSchedules.startMinute,
      endMinute: passageSchedules.endMinute,
      color: passageSchedules.color,
    })
    .from(passageSchedules)
    .where(
      and(eq(passageSchedules.listId, listId), passageScheduleOpenTo(user)),
    )
    .orderBy(
      asc(passageSchedules.startMinute),
      asc(passageSchedules.createdAt),
      asc(passageSchedules.id),
    );
  return rows.flatMap(({ id, ...fields }) => {
    const schedule = SCHEDULE_REQUEST.safeParse(fields).data;
    if (schedule === undefined) {
      return [];
    }
    return [{ id, ...schedule }];
  });
}

// The passage's schedules in start-time order, or undefined when the
// passage isn't open to user.
function readPassageSchedules(
  user: UserId,
  passage: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  return withAppErrors(
    "readPassageSchedules",
    async (): Promise<readonly PassageSchedule[] | undefined> => {
      const db = getDb();
      const { questId, listId } = passage;
      if ((await readPassage(db, user, questId, listId)) === undefined) {
        return undefined;
      }
      return await schedulesOf(db, user, passage);
    },
  );
}

export { readPassageSchedules, schedulesOf };
