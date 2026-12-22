// Adds, changes and removes a passage's schedules. Everyone a passage is
// open to may change its schedules.

import { and, eq } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import type {
  PassageSchedule,
  ScheduleRequest,
} from "@/domain/schedules/passage-schedule.ts";
import {
  type PassageAddress,
  schedulesOf,
} from "@/server/db/features/schedules/schedule-reads.ts";
import { lockAccountForWrite } from "@/server/db/shared/account-write-lock.ts";
import { inTransaction, type Transaction } from "@/server/db/shared/client.ts";
import { lockPassageGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import { passageScheduleOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { passageSchedules } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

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

export { removePassageSchedule, savePassageSchedule };
