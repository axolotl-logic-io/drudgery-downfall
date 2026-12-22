// A passage's schedules: the reads its settings list, and the writes that
// add, change and remove one. Everyone a passage is open to may change its
// schedules.
import { and, asc, eq } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
  type ScheduleRequest,
} from "@/domain/schedules/passage-schedule.ts";
import { lockAccountForWrite } from "@/server/infrastructure/db/account-write-lock.ts";
import {
  getDb,
  inTransaction,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { lockPassageGrimoires } from "@/server/infrastructure/db/grimoire-write-lock.ts";
import {
  passageOpenTo,
  passageScheduleOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import {
  passageSchedules,
  passages,
} from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
}

type Db = Transaction | ReturnType<typeof getDb>;

// The passage's schedules in start-time order, or undefined when the
// passage isn't open to user.
async function schedulesOf(
  db: Db,
  user: UserId,
  { questId, listId }: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  const [passage] = await db
    .select({ id: passages.id })
    .from(passages)
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.id, listId),
        passageOpenTo(user),
      ),
    );
  if (passage === undefined) {
    return undefined;
  }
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

function readPassageSchedules(
  user: UserId,
  passage: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  return withAppErrors("readPassageSchedules", () =>
    schedulesOf(getDb(), user, passage),
  );
}

// Runs change once the passage's quest is locked, then answers with the
// passage's schedules, or undefined when the passage or the schedule
// isn't open to user.
async function changeSchedules(
  name: string,
  user: UserId,
  passage: PassageAddress,
  change: (tx: Transaction) => Promise<"saved" | "missing">,
): Promise<readonly PassageSchedule[] | undefined> {
  const schedules = await withAppErrors(name, () =>
    inTransaction(
      async (tx): Promise<readonly PassageSchedule[] | undefined> => {
        if ((await lockAccountForWrite(tx, user)) === "missing") {
          return undefined;
        }
        const locked = await lockPassageGrimoires(tx, user, [passage.questId]);
        if (locked.length === 0) {
          return undefined;
        }
        if ((await schedulesOf(tx, user, passage)) === undefined) {
          return undefined;
        }
        if ((await change(tx)) === "missing") {
          return undefined;
        }
        return await schedulesOf(tx, user, passage);
      },
    ),
  );
  if (schedules !== undefined) {
    expireReads({ quests: [passage.questId] });
  }
  return schedules;
}

// Adds a schedule to the passage, or, with an id, changes that one of its
// schedules.
function savePassageSchedule(
  user: UserId,
  passage: PassageAddress,
  schedule: ScheduleRequest,
  id?: string,
): Promise<readonly PassageSchedule[] | undefined> {
  const fields = {
    days: schedule.days,
    startMinute: schedule.startMinute,
    endMinute: schedule.endMinute,
    color: schedule.color,
  };
  return changeSchedules("savePassageSchedule", user, passage, async (tx) => {
    if (id === undefined) {
      await tx
        .insert(passageSchedules)
        .values({ listId: passage.listId, ...fields });
      return "saved";
    }
    const updated = await tx
      .update(passageSchedules)
      .set(fields)
      .where(
        and(
          eq(passageSchedules.id, id),
          eq(passageSchedules.listId, passage.listId),
          passageScheduleOpenTo(user),
        ),
      )
      .returning({ id: passageSchedules.id });
    if (updated.length === 0) {
      return "missing";
    }
    return "saved";
  });
}

function removePassageSchedule(
  user: UserId,
  passage: PassageAddress,
  id: string,
): Promise<readonly PassageSchedule[] | undefined> {
  return changeSchedules("removePassageSchedule", user, passage, async (tx) => {
    const removed = await tx
      .delete(passageSchedules)
      .where(
        and(
          eq(passageSchedules.id, id),
          eq(passageSchedules.listId, passage.listId),
          passageScheduleOpenTo(user),
        ),
      )
      .returning({ id: passageSchedules.id });
    if (removed.length === 0) {
      return "missing";
    }
    return "saved";
  });
}

export { readPassageSchedules, removePassageSchedule, savePassageSchedule };
